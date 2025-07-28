const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

// Cors configuration
app.use(cors());

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const admin = require("firebase-admin");

// Initialize Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert({
    type: "service_account",
    project_id: process.env.FIREBASE_PROJECT_ID,
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: process.env.FIREBASE_AUTH_URI,
    token_uri: process.env.FIREBASE_TOKEN_URI,
    auth_provider_x509_cert_url:
      process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
    universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN,
  }),
  projectId: process.env.FIREBASE_PROJECT_ID,
});

// Middleware
app.use(cors({ origin: "*" }));
app.use(express.json());

// Authentication Middleware
const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please provide a valid token.",
      });
    }

    const idToken = authHeader.split(" ")[1];
    const decodedToken = await admin.auth().verifyIdToken(idToken);

    // Get user data from database
    const user = await users.findOne({ uid: decodedToken.uid });

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      role: user?.role || "user",
      ...user,
    };

    next();
  } catch (error) {
    console.error("Authentication error:", error);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token. Please login again.",
    });
  }
};

// Role-based authorization middleware
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const userRole = req.user.role || "user";

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(" or ")}`,
      });
    }

    next();
  };
};

// Admin-only middleware
const requireAdmin = requireRole(["admin"]);

// Member or Admin middleware
const requireMemberOrAdmin = requireRole(["member", "admin"]);

// MongoDB Connection
const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Database and Collections
let db, users, apartments, agreements, announcements, coupons, payments;

async function run() {
  try {
    // Connect the client to the server
    await client.connect();

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );

    // Initialize database and collections
    db = client.db("BuilNest");
    users = db.collection("users");
    apartments = db.collection("apartments");
    agreements = db.collection("agreements");
    announcements = db.collection("announcements");
    coupons = db.collection("coupons");
    payments = db.collection("payments");

    console.log("Database and collections initialized successfully!");

    app.get("/", async (req, res) => {
      res.json({
        success: true,
        message: "BuildNest Server is running!",
        timestamp: new Date().toISOString(),
      });
    });

    // Health check route
    app.get("/api/health", async (req, res) => {
      res.json({
        success: true,
        message: "Server is healthy",
        timestamp: new Date().toISOString(),
        database: db ? "connected" : "disconnected",
      });
    });

    // User management routes

    // Save user data after Firebase authentication
    app.post("/api/auth/save-user", async (req, res) => {
      try {
        const { uid, email, name, photoURL } = req.body;

        if (!uid || !email) {
          return res.status(400).json({
            success: false,
            message: "UID and email are required",
          });
        }

        // Check if user already exists
        const existingUser = await users.findOne({ uid });
        if (existingUser) {
          return res.json({
            success: true,
            message: "User already exists",
            data: existingUser,
          });
        }

        const userData = {
          uid,
          email,
          name: name || email.split("@")[0],
          photoURL: photoURL || "",
          role: "user", // Default role
          createdAt: new Date(),
          updatedAt: new Date(),
          agreementAcceptDate: null,
          apartmentInfo: {
            floor: "none",
            block: "none",
            roomNo: "none",
          },
        };

        const result = await users.insertOne(userData);

        res.status(201).json({
          success: true,
          message: "User saved successfully",
          data: {
            userId: result.insertedId,
            ...userData,
          },
        });
      } catch (error) {
        console.error("Error saving user:", error);
        res.status(500).json({
          success: false,
          message: "Failed to save user data",
        });
      }
    });

    // Log password change activity
    app.post(
      "/api/auth/password-changed",
      authenticateUser,
      async (req, res) => {
        try {
          const { uid, email, timestamp } = req.body;

          if (!uid || !email) {
            return res.status(400).json({
              success: false,
              message: "UID and email are required",
            });
          }

          // Update user's lastPasswordChange timestamp
          await users.updateOne(
            { uid },
            {
              $set: {
                lastPasswordChange: new Date(timestamp),
                updatedAt: new Date(),
              },
            }
          );

          // Optional: Log the activity (you can create a separate collection for security logs)
          const activityLog = {
            uid,
            email,
            activity: "password_changed",
            timestamp: new Date(timestamp),
            ipAddress: req.ip,
            userAgent: req.get("User-Agent"),
          };

          // Insert into activity logs collection (optional)
          // await activityLogs.insertOne(activityLog);

          res.json({
            success: true,
            message: "Password change logged successfully",
          });
        } catch (error) {
          console.error("Error logging password change:", error);
          res.status(500).json({
            success: false,
            message: "Failed to log password change",
          });
        }
      }
    );

    // Register/Create user profile
    app.post("/api/auth/register", authenticateUser, async (req, res) => {
      try {
        const { role = "user" } = req.body;
        const firebaseUser = req.user;

        // Check if user already exists
        const existingUser = await users.findOne({ uid: firebaseUser.uid });
        if (existingUser) {
          return res.status(400).json({
            success: false,
            message: "User profile already exists",
          });
        }

        const userData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          name:
            firebaseUser.name || firebaseUser.email?.split("@")[0] || "User",
          role: role,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const result = await users.insertOne(userData);

        res.status(201).json({
          success: true,
          message: "User profile created successfully",
          data: {
            userId: result.insertedId,
            ...userData,
          },
        });
      } catch (error) {
        console.error("Error creating user:", error);
        res.status(500).json({
          success: false,
          message: "Failed to create user profile",
        });
      }
    });

    // Get current user profile
    app.get("/api/auth/profile", authenticateUser, async (req, res) => {
      try {
        const user = await users.findOne({ uid: req.user.uid });

        if (!user) {
          return res.status(404).json({
            success: false,
            message: "User profile not found",
          });
        }

        res.json({
          success: true,
          data: user,
        });
      } catch (error) {
        console.error("Error fetching user profile:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch user profile",
        });
      }
    });

    // Get user by UID (public route for auth purposes)
    app.get("/api/users/:uid", async (req, res) => {
      try {
        const user = await users.findOne({ uid: req.params.uid });

        if (!user) {
          return res.status(404).json({
            success: false,
            message: "User not found",
          });
        }

        res.json({
          success: true,
          data: user,
        });
      } catch (error) {
        console.error("Error fetching user:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch user",
        });
      }
    });

    // Update user profile
    app.put("/api/auth/profile", authenticateUser, async (req, res) => {
      try {
        const { name } = req.body;

        const updateData = {
          updatedAt: new Date(),
        };

        if (name) updateData.name = name;

        const result = await users.updateOne(
          { uid: req.user.uid },
          { $set: updateData }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({
            success: false,
            message: "User profile not found",
          });
        }

        res.json({
          success: true,
          message: "Profile updated successfully",
        });
      } catch (error) {
        console.error("Error updating profile:", error);
        res.status(500).json({
          success: false,
          message: "Failed to update profile",
        });
      }
    });

    // Apartment Routes

    // Get all apartments with pagination and search
    app.get("/api/apartments", async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 6;
        const minRent = req.query.minRent ? parseInt(req.query.minRent) : null;
        const maxRent = req.query.maxRent ? parseInt(req.query.maxRent) : null;

        const skip = (page - 1) * limit;

        // Build query for rent range filter
        let query = {};
        if (minRent !== null || maxRent !== null) {
          query.rent = {};
          if (minRent !== null) query.rent.$gte = minRent;
          if (maxRent !== null) query.rent.$lte = maxRent;
        }

        // Check if apartments collection exists and has data
        const apartmentCount = await apartments.countDocuments();

        if (apartmentCount === 0) {
          return res.json({
            success: true,
            data: {
              apartments: [],
              currentPage: page,
              totalPages: 0,
              totalApartments: 0,
              hasNextPage: false,
              hasPrevPage: false,
            },
            message: "No apartments found. Please import sample data first.",
          });
        }

        // Get total count for pagination
        const totalApartments = await apartments.countDocuments(query);
        const totalPages = Math.ceil(totalApartments / limit);

        // Get apartments with pagination
        const apartmentList = await apartments
          .find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .toArray();

        res.json({
          success: true,
          data: {
            apartments: apartmentList,
            currentPage: page,
            totalPages,
            totalApartments,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1,
          },
        });
      } catch (error) {
        console.error("Error fetching apartments:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch apartments",
          error: error.message,
        });
      }
    });

    // Create new apartment (admin only)
    app.post(
      "/api/apartments",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const { floorNo, blockName, apartmentNo, rent, image } = req.body;

          // Validate required fields
          if (!floorNo || !blockName || !apartmentNo || !rent) {
            return res.status(400).json({
              success: false,
              message: "Required fields: floorNo, blockName, apartmentNo, rent",
            });
          }

          // Check if apartment already exists
          const existingApartment = await apartments.findOne({
            floorNo,
            blockName,
            apartmentNo,
          });

          if (existingApartment) {
            return res.status(400).json({
              success: false,
              message: "Apartment already exists",
            });
          }

          const apartmentData = {
            floorNo,
            blockName,
            apartmentNo,
            rent: parseInt(rent),
            image: image || "",
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: req.user.uid,
          };

          const result = await apartments.insertOne(apartmentData);

          res.status(201).json({
            success: true,
            message: "Apartment created successfully",
            data: {
              apartmentId: result.insertedId,
              ...apartmentData,
            },
          });
        } catch (error) {
          console.error("Error creating apartment:", error);
          res.status(500).json({
            success: false,
            message: "Failed to create apartment",
          });
        }
      }
    );

    // Update apartment (admin only)
    app.patch(
      "/api/apartments/:id",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const updateData = { ...req.body };
          delete updateData._id; // Remove _id if present
          updateData.updatedAt = new Date();
          updateData.updatedBy = req.user.uid;

          const result = await apartments.updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: updateData }
          );

          if (result.matchedCount === 0) {
            return res.status(404).json({
              success: false,
              message: "Apartment not found",
            });
          }

          res.json({
            success: true,
            message: "Apartment updated successfully",
          });
        } catch (error) {
          console.error("Error updating apartment:", error);
          res.status(500).json({
            success: false,
            message: "Failed to update apartment",
          });
        }
      }
    );

    // Delete apartment (admin only)
    app.delete(
      "/api/apartments/:id",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const result = await apartments.deleteOne({
            _id: new ObjectId(req.params.id),
          });

          if (result.deletedCount === 0) {
            return res.status(404).json({
              success: false,
              message: "Apartment not found",
            });
          }

          res.json({
            success: true,
            message: "Apartment deleted successfully",
          });
        } catch (error) {
          console.error("Error deleting apartment:", error);
          res.status(500).json({
            success: false,
            message: "Failed to delete apartment",
          });
        }
      }
    );

    // Get single apartment by ID
    app.get("/api/apartments/:id", async (req, res) => {
      try {
        const apartment = await apartments.findOne({
          _id: new ObjectId(req.params.id),
        });
        if (!apartment) {
          return res.status(404).json({
            success: false,
            message: "Apartment not found",
          });
        }
        res.json({
          success: true,
          data: apartment,
        });
      } catch (error) {
        console.error("Error fetching apartment:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch apartment",
        });
      }
    });

    // Agreement Routes

    // Create new agreement (requires authentication)
    app.post("/api/agreements", authenticateUser, async (req, res) => {
      try {
        const { floorNo, blockName, apartmentNo, rent } = req.body;
        const { uid, email, name } = req.user;

        // Validate required fields
        if (!floorNo || !blockName || !apartmentNo || !rent) {
          return res.status(400).json({
            success: false,
            message: "Required fields: floorNo, blockName, apartmentNo, rent",
          });
        }

        // Check if user already applied for this specific apartment
        const duplicateApplication = await agreements.findOne({
          userEmail: email,
          floorNo,
          blockName,
          apartmentNo,
          status: { $in: ["pending", "approved"] },
        });

        if (duplicateApplication) {
          return res.status(400).json({
            success: false,
            message: "You have already applied for this specific apartment",
          });
        }

        // Check if this specific apartment already has a pending or approved agreement from any user
        const apartmentTaken = await agreements.findOne({
          floorNo,
          blockName,
          apartmentNo,
          status: { $in: ["pending", "approved"] },
        });

        if (apartmentTaken) {
          return res.status(400).json({
            success: false,
            message:
              "This apartment is already taken or has a pending application",
          });
        }

        const agreementData = {
          userId: uid,
          userName: name,
          userEmail: email,
          floorNo,
          blockName,
          apartmentNo,
          rent: parseInt(rent),
          status: "pending",
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const result = await agreements.insertOne(agreementData);

        res.status(201).json({
          success: true,
          message: "Agreement application submitted successfully",
          data: {
            agreementId: result.insertedId,
            ...agreementData,
          },
        });
      } catch (error) {
        console.error("Error creating agreement:", error);
        res.status(500).json({
          success: false,
          message: "Failed to submit agreement application",
        });
      }
    });

    // Get current user's agreements (requires authentication)
    app.get("/api/agreements/my", authenticateUser, async (req, res) => {
      try {
        const userAgreements = await agreements
          .find({ userEmail: req.user.email })
          .sort({ createdAt: -1 })
          .toArray();

        res.json({
          success: true,
          data: userAgreements,
        });
      } catch (error) {
        console.error("Error fetching user agreements:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch agreements",
        });
      }
    });

    // Get user's agreements by email (admin only)
    app.get(
      "/api/agreements/user/:email",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const userEmail = req.params.email;
          const userAgreements = await agreements
            .find({ userEmail })
            .sort({ createdAt: -1 })
            .toArray();

          res.json({
            success: true,
            data: userAgreements,
          });
        } catch (error) {
          console.error("Error fetching user agreements:", error);
          res.status(500).json({
            success: false,
            message: "Failed to fetch agreements",
          });
        }
      }
    );

    // Get all agreements (admin only)
    app.get(
      "/api/agreements",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const page = parseInt(req.query.page) || 1;
          const limit = parseInt(req.query.limit) || 10;
          const skip = (page - 1) * limit;

          const totalAgreements = await agreements.countDocuments();
          const totalPages = Math.ceil(totalAgreements / limit);

          const agreementList = await agreements
            .find({})
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .toArray();

          res.json({
            success: true,
            data: {
              agreements: agreementList,
              currentPage: page,
              totalPages,
              totalAgreements,
            },
          });
        } catch (error) {
          console.error("Error fetching agreements:", error);
          res.status(500).json({
            success: false,
            message: "Failed to fetch agreements",
          });
        }
      }
    );

    // Update agreement status (admin only)
    app.patch(
      "/api/agreements/:id",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const { status } = req.body;

          if (!["pending", "approved", "rejected"].includes(status)) {
            return res.status(400).json({
              success: false,
              message: "Status must be pending, approved, or rejected",
            });
          }

          // Get the agreement details first
          const agreement = await agreements.findOne({
            _id: new ObjectId(req.params.id),
          });
          if (!agreement) {
            return res.status(404).json({
              success: false,
              message: "Agreement not found",
            });
          }

          // If approved, update user role to member and add apartment info
          if (status === "approved") {
            await users.updateOne(
              { email: agreement.userEmail },
              {
                $set: {
                  role: "member",
                  agreementAcceptDate: new Date(),
                  apartmentInfo: {
                    floor: agreement.floorNo,
                    block: agreement.blockName,
                    roomNo: agreement.apartmentNo,
                  },
                  updatedAt: new Date(),
                },
              }
            );
          }

          const result = await agreements.updateOne(
            { _id: new ObjectId(req.params.id) },
            {
              $set: {
                status,
                updatedAt: new Date(),
                reviewedBy: req.user.uid,
                reviewedAt: new Date(),
              },
            }
          );

          // Remove from agreements collection after processing
          if (status !== "pending") {
            await agreements.deleteOne({ _id: new ObjectId(req.params.id) });
          }

          res.json({
            success: true,
            message: "Agreement status updated successfully",
          });
        } catch (error) {
          console.error("Error updating agreement:", error);
          res.status(500).json({
            success: false,
            message: "Failed to update agreement status",
          });
        }
      }
    );

    // Announcement Routes

    // Get all announcements
    app.get("/api/announcements", async (req, res) => {
      try {
        const announcementList = await announcements
          .find({})
          .sort({ createdAt: -1 })
          .toArray();

        res.json({
          success: true,
          data: announcementList,
        });
      } catch (error) {
        console.error("Error fetching announcements:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch announcements",
        });
      }
    });

    // Create announcement (admin only)
    app.post(
      "/api/announcements",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const { title, description } = req.body;

          if (!title || !description) {
            return res.status(400).json({
              success: false,
              message: "Title and description are required",
            });
          }

          const announcementData = {
            title,
            description,
            createdBy: req.user.uid,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          const result = await announcements.insertOne(announcementData);

          res.status(201).json({
            success: true,
            message: "Announcement created successfully",
            data: {
              announcementId: result.insertedId,
              ...announcementData,
            },
          });
        } catch (error) {
          console.error("Error creating announcement:", error);
          res.status(500).json({
            success: false,
            message: "Failed to create announcement",
          });
        }
      }
    );

    // Coupon Routes

    // Get all coupons
    app.get("/api/coupons", authenticateUser, async (req, res) => {
      try {
        const couponList = await coupons
          .find({})
          .sort({ createdAt: -1 })
          .toArray();

        res.json({
          success: true,
          data: couponList,
        });
      } catch (error) {
        console.error("Error fetching coupons:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch coupons",
        });
      }
    });

    // Create coupon (admin only)
    app.post(
      "/api/coupons",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const {
            couponCode,
            discountPercentage,
            description,
            isAvailable = true,
          } = req.body;

          if (!couponCode || !discountPercentage) {
            return res.status(400).json({
              success: false,
              message: "Coupon code and discount percentage are required",
            });
          }

          // Check if coupon already exists
          const existingCoupon = await coupons.findOne({ couponCode });
          if (existingCoupon) {
            return res.status(400).json({
              success: false,
              message: "Coupon code already exists",
            });
          }

          const couponData = {
            couponCode,
            discountPercentage: parseInt(discountPercentage),
            description: description || "",
            isAvailable,
            createdBy: req.user.uid,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          const result = await coupons.insertOne(couponData);

          res.status(201).json({
            success: true,
            message: "Coupon created successfully",
            data: {
              couponId: result.insertedId,
              ...couponData,
            },
          });
        } catch (error) {
          console.error("Error creating coupon:", error);
          res.status(500).json({
            success: false,
            message: "Failed to create coupon",
          });
        }
      }
    );

    // Update coupon availability (admin only)
    app.patch(
      "/api/coupons/:id",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const { isAvailable } = req.body;

          const result = await coupons.updateOne(
            { _id: new ObjectId(req.params.id) },
            {
              $set: {
                isAvailable,
                updatedAt: new Date(),
              },
            }
          );

          if (result.matchedCount === 0) {
            return res.status(404).json({
              success: false,
              message: "Coupon not found",
            });
          }

          res.json({
            success: true,
            message: "Coupon availability updated successfully",
          });
        } catch (error) {
          console.error("Error updating coupon:", error);
          res.status(500).json({
            success: false,
            message: "Failed to update coupon",
          });
        }
      }
    );

    // Validate coupon
    app.post("/api/coupons/validate", authenticateUser, async (req, res) => {
      try {
        const { couponCode } = req.body;

        const coupon = await coupons.findOne({
          couponCode,
          isAvailable: true,
        });

        if (!coupon) {
          return res.status(404).json({
            success: false,
            message: "Invalid or unavailable coupon",
          });
        }

        res.json({
          success: true,
          data: coupon,
        });
      } catch (error) {
        console.error("Error validating coupon:", error);
        res.status(500).json({
          success: false,
          message: "Failed to validate coupon",
        });
      }
    });

    // Payment Routes

    // Create payment (member only)
    app.post(
      "/api/payments",
      authenticateUser,
      requireMemberOrAdmin,
      async (req, res) => {
        try {
          const { month, rent, couponCode } = req.body;
          const { uid, email } = req.user;

          // Get user details
          const user = await users.findOne({ uid });
          if (!user || user.role !== "member") {
            return res.status(403).json({
              success: false,
              message: "Only members can make payments",
            });
          }

          let finalRent = rent;
          let appliedCoupon = null;

          // Apply coupon if provided
          if (couponCode) {
            const coupon = await coupons.findOne({
              couponCode,
              isAvailable: true,
            });

            if (coupon) {
              finalRent = rent - (rent * coupon.discountPercentage) / 100;
              appliedCoupon = coupon;
            }
          }

          const paymentData = {
            userId: uid,
            userEmail: email,
            userName: user.name,
            floor: user.apartmentInfo.floor,
            block: user.apartmentInfo.block,
            apartmentNo: user.apartmentInfo.roomNo,
            month,
            originalRent: rent,
            finalRent,
            couponApplied: appliedCoupon
              ? {
                  code: appliedCoupon.couponCode,
                  discount: appliedCoupon.discountPercentage,
                }
              : null,
            status: "completed",
            createdAt: new Date(),
          };

          const result = await payments.insertOne(paymentData);

          res.status(201).json({
            success: true,
            message: "Payment completed successfully",
            data: {
              paymentId: result.insertedId,
              ...paymentData,
            },
          });
        } catch (error) {
          console.error("Error processing payment:", error);
          res.status(500).json({
            success: false,
            message: "Failed to process payment",
          });
        }
      }
    );

    // Get payment history for current user (member only)
    app.get(
      "/api/payments/my",
      authenticateUser,
      requireMemberOrAdmin,
      async (req, res) => {
        try {
          const paymentHistory = await payments
            .find({ userId: req.user.uid })
            .sort({ createdAt: -1 })
            .toArray();

          res.json({
            success: true,
            data: paymentHistory,
          });
        } catch (error) {
          console.error("Error fetching payment history:", error);
          res.status(500).json({
            success: false,
            message: "Failed to fetch payment history",
          });
        }
      }
    );

    // Member Management Routes

    // Get all members (admin only)
    app.get(
      "/api/members",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const members = await users
            .find({ role: "member" })
            .sort({ createdAt: -1 })
            .toArray();

          res.json({
            success: true,
            data: members,
          });
        } catch (error) {
          console.error("Error fetching members:", error);
          res.status(500).json({
            success: false,
            message: "Failed to fetch members",
          });
        }
      }
    );

    // Remove member (change role to user) (admin only)
    app.patch(
      "/api/members/:email/remove",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const result = await users.updateOne(
            { email: req.params.email, role: "member" },
            {
              $set: {
                role: "user",
                agreementAcceptDate: null,
                apartmentInfo: {
                  floor: "none",
                  block: "none",
                  roomNo: "none",
                },
                updatedAt: new Date(),
              },
            }
          );

          if (result.matchedCount === 0) {
            return res.status(404).json({
              success: false,
              message: "Member not found",
            });
          }

          res.json({
            success: true,
            message: "Member removed successfully",
          });
        } catch (error) {
          console.error("Error removing member:", error);
          res.status(500).json({
            success: false,
            message: "Failed to remove member",
          });
        }
      }
    );

    // Admin Statistics Routes

    // Get admin dashboard statistics (admin only)
    app.get(
      "/api/admin/stats",
      authenticateUser,
      requireAdmin,
      async (req, res) => {
        try {
          const totalRooms = await apartments.countDocuments();
          const totalUsers = await users.countDocuments({ role: "user" });
          const totalMembers = await users.countDocuments({ role: "member" });
          const occupiedRooms = totalMembers;
          const availableRooms = totalRooms - occupiedRooms;

          const stats = {
            totalRooms,
            availableRooms,
            occupiedRooms,
            availableRoomsPercentage:
              totalRooms > 0
                ? ((availableRooms / totalRooms) * 100).toFixed(1)
                : 0,
            occupiedRoomsPercentage:
              totalRooms > 0
                ? ((occupiedRooms / totalRooms) * 100).toFixed(1)
                : 0,
            totalUsers,
            totalMembers,
          };

          res.json({
            success: true,
            data: stats,
          });
        } catch (error) {
          console.error("Error fetching admin statistics:", error);
          res.status(500).json({
            success: false,
            message: "Failed to fetch statistics",
          });
        }
      }
    );

    app.listen(PORT, () => {
      console.log(`Server is listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
  }
  // Note: We don't close the connection here as we want to keep it open for the server
}

run().catch(console.dir);

// Routes
// Root route
