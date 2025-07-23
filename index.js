const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

var admin = require("firebase-admin");




// Middleware
app.use(cors());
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
let db, usersCollection, servicesCollection;

async function run() {
  try {
    // Connect the client to the server
    await client.connect();
    
    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
    
    // Initialize database and collections
    db = client.db("buildnest_db");
    usersCollection = db.collection("users");
    servicesCollection = db.collection("services");
    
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
    const existingUser = await usersCollection.findOne({ uid: firebaseUser.uid });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const result = await usersCollection.insertOne(userData);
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
    const user = await usersCollection.findOne({ uid: req.firebaseUser.uid });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ message: 'Failed to fetch user profile' });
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