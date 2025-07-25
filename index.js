const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

var admin = require("firebase-admin");




// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:5173'],
  credentials: true
}));
app.use(express.json());

// MongoDB Connection
const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Database and Collections
let db, users, apartments, agreements;

async function run() {
  try {
    // Connect the client to the server
    await client.connect();
    
    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
    
    // Initialize database and collections
    db = client.db("BuilNest");
    users = db.collection("users");
    apartments = db.collection("apartments");
    agreements = db.collection("agreements");

    console.log("Database and collections initialized successfully!");
    
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
  }
  // Note: We don't close the connection here as we want to keep it open for the server
}

run().catch(console.dir);

// Firebase Auth Middleware (Development Mode)
// For production, uncomment Firebase initialization above and update this middleware
const verifyFirebaseToken = async (req, res, next) => {
  // Development mode - skip Firebase verification
  console.log("Development mode: Skipping Firebase token verification");
  req.firebaseUser = { 
    uid: 'dev_user_' + Date.now(), 
    email: 'dev@buildnest.com', 
    name: 'Development User' 
  };
  return next();

  /* 
  // Production Firebase verification code:
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }

  const idToken = authHeader.split(' ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    req.firebaseUser = decodedToken;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized: Invalid token' });
  }
  */
};

// Routes
// Root route
app.get("/", async (req, res) => {
  res.send("BuildNest Server is running!");
});

// Test protected route
app.get("/protected", verifyFirebaseToken, async (req, res) => {
  console.log("Firebase User:", req.firebaseUser);
  res.json({ 
    message: "Protected route accessed successfully!",
    user: {
      uid: req.firebaseUser.uid,
      email: req.firebaseUser.email,
      name: req.firebaseUser.name || 'N/A'
    }
  });
});

// User management routes
app.post("/api/users", verifyFirebaseToken, async (req, res) => {
  try {
    const { role = 'user' } = req.body;
    const firebaseUser = req.firebaseUser;
    
    const userData = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      name: firebaseUser.name || firebaseUser.email.split('@')[0],
      role: role,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Check if user already exists
    const existingUser = await users.findOne({ uid: firebaseUser.uid });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const result = await users.insertOne(userData);
    res.status(201).json({ 
      message: 'User created successfully', 
      userId: result.insertedId,
      user: userData 
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ message: 'Failed to create user' });
  }
});

app.get("/api/users/profile", verifyFirebaseToken, async (req, res) => {
  try {
    const user = await users.findOne({ uid: req.firebaseUser.uid });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ message: 'Failed to fetch user profile' });
  }
});

// Apartment Routes

// Get all apartments with pagination and search
app.get("/api/apartments", async (req, res) => {
  try {
    console.log('Received request for apartments:', req.query);
    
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
    
    console.log('Query:', query);
    console.log('Pagination:', { page, limit, skip });
    
    // Check if apartments collection exists and has data
    const apartmentCount = await apartments.countDocuments();
    console.log('Total apartments in database:', apartmentCount);
    
    if (apartmentCount === 0) {
      return res.json({
        success: true,
        data: {
          apartments: [],
          currentPage: page,
          totalPages: 0,
          totalApartments: 0,
          hasNextPage: false,
          hasPrevPage: false
        },
        message: 'No apartments found. Please import sample data first.'
      });
    }
    
    // Get total count for pagination
    const totalApartments = await apartments.countDocuments(query);
    const totalPages = Math.ceil(totalApartments / limit);
    
    console.log('Filtered count:', totalApartments);
    
    // Get apartments with pagination
    const apartmentList = await apartments
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();
    
    console.log('Retrieved apartments:', apartmentList.length);
    
    res.json({
      success: true,
      data: {
        apartments: apartmentList,
        currentPage: page,
        totalPages,
        totalApartments,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    console.error('Error fetching apartments:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch apartments',
      error: error.message
    });
  }
});

// Get single apartment by ID
app.get("/api/apartments/:id", async (req, res) => {
  try {
    const apartment = await apartments.findOne({ _id: new ObjectId(req.params.id) });
    if (!apartment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Apartment not found' 
      });
    }
    res.json({
      success: true,
      data: apartment
    });
  } catch (error) {
    console.error('Error fetching apartment:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch apartment' 
    });
  }
});

// Agreement Routes

// Create new agreement
app.post("/api/agreements", async (req, res) => {
  try {
    const { userName, userEmail, floorNo, blockName, apartmentNo, rent } = req.body;
    
    // Validate required fields
    if (!userName || !userEmail || !floorNo || !blockName || !apartmentNo || !rent) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      });
    }
    
    // Check if user already has a pending or approved agreement
    const existingAgreement = await agreements.findOne({
      userEmail: userEmail,
      status: { $in: ['pending', 'approved'] }
    });
    
    if (existingAgreement) {
      return res.status(400).json({
        success: false,
        message: 'You have already applied for an apartment'
      });
    }
    
    // Check if this specific apartment already has a pending or approved agreement
    const apartmentTaken = await agreements.findOne({
      floorNo,
      blockName,
      apartmentNo,
      status: { $in: ['pending', 'approved'] }
    });
    
    if (apartmentTaken) {
      return res.status(400).json({
        success: false,
        message: 'This apartment is already taken or has a pending application'
      });
    }
    
    const agreementData = {
      userName,
      userEmail,
      floorNo,
      blockName,
      apartmentNo,
      rent,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const result = await agreements.insertOne(agreementData);
    
    res.status(201).json({
      success: true,
      message: 'Agreement application submitted successfully',
      data: {
        agreementId: result.insertedId,
        ...agreementData
      }
    });
  } catch (error) {
    console.error('Error creating agreement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit agreement application'
    });
  }
});

// Get user's agreements
app.get("/api/agreements/user/:email", async (req, res) => {
  try {
    const userEmail = req.params.email;
    const userAgreements = await agreements
      .find({ userEmail })
      .sort({ createdAt: -1 })
      .toArray();
    
    res.json({
      success: true,
      data: userAgreements
    });
  } catch (error) {
    console.error('Error fetching user agreements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch agreements'
    });
  }
});

// Get all agreements (admin only)
app.get("/api/agreements", async (req, res) => {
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
        totalAgreements
      }
    });
  } catch (error) {
    console.error('Error fetching agreements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch agreements'
    });
  }
});

// Add new apartment (admin only)
app.post("/api/apartments", async (req, res) => {
  try {
    const { image, floorNo, blockName, apartmentNo, rent, description, bedrooms, bathrooms, sqft, amenities } = req.body;
    
    // Validate required fields
    if (!image || !floorNo || !blockName || !apartmentNo || !rent) {
      return res.status(400).json({
        success: false,
        message: 'Required fields: image, floorNo, blockName, apartmentNo, rent'
      });
    }
    
    // Check if apartment already exists
    const existingApartment = await apartments.findOne({
      floorNo,
      blockName,
      apartmentNo
    });
    
    if (existingApartment) {
      return res.status(400).json({
        success: false,
        message: 'Apartment already exists with this floor, block, and apartment number'
      });
    }
    
    const apartmentData = {
      image,
      floorNo,
      blockName,
      apartmentNo,
      rent: parseInt(rent),
      description: description || '',
      bedrooms: bedrooms || 1,
      bathrooms: bathrooms || 1,
      sqft: sqft || 0,
      amenities: amenities || [],
      isAvailable: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const result = await apartments.insertOne(apartmentData);
    
    res.status(201).json({
      success: true,
      message: 'Apartment added successfully',
      data: {
        apartmentId: result.insertedId,
        ...apartmentData
      }
    });
  } catch (error) {
    console.error('Error adding apartment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add apartment'
    });
  }
});

// Update agreement status (admin only)
app.patch("/api/agreements/:id", async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be pending, approved, or rejected'
      });
    }
    
    const result = await agreements.updateOne(
      { _id: new ObjectId(req.params.id) },
      { 
        $set: { 
          status, 
          updatedAt: new Date() 
        } 
      }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Agreement not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Agreement status updated successfully'
    });
  } catch (error) {
    console.error('Error updating agreement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update agreement status'
    });
  }
});



app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});


/*
1. send token from client side
2. receive from server
3. decode the token from server
*/