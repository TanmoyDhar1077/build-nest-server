# 🏢 BuildNest - Apartment Management System (Backend)

[![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)](https://mongodb.com/)
[![Firebase](https://img.shields.io/badge/Firebase-039BE5?style=for-the-badge&logo=Firebase&logoColor=white)](https://firebase.google.com/)

A comprehensive backend API for apartment management system that handles user authentication, apartment listings, rental agreements, payments, announcements, and administrative functions.

## 🚀 Live Demo

- **Frontend**: [BuildNest Live Site](https://build-nest.netlify.app/)
- **Backend API**: [BuildNest API](https://your-backend-url.vercel.app)

## 📋 Table of Contents

- [Features](#-features)
- [Technology Stack](#-technology-stack)
- [API Endpoints](#-api-endpoints)
- [Installation](#-installation)
- [Environment Variables](#-environment-variables)
- [Usage](#-usage)
- [Database Schema](#-database-schema)
- [Authentication](#-authentication)
- [Deployment](#-deployment)
- [Contributing](#-contributing)

## ✨ Features

### 🔐 Authentication & Authorization
- Firebase Authentication integration
- Role-based access control (User, Member, Admin)
- JWT token validation
- Secure password management
- User profile management

### 🏠 Apartment Management
- CRUD operations for apartments
- Advanced search and filtering
- Pagination support
- Image upload capability
- Rent range filtering

### 📄 Agreement System
- Rental agreement applications
- Status tracking (Pending, Approved, Rejected)
- Admin approval workflow
- Automatic role updates
- Duplicate application prevention

### 💰 Payment System
- Secure payment processing
- Payment history tracking
- Coupon system integration
- Monthly rent payments
- Payment validation

### 🎟️ Coupon Management
- Create and manage discount coupons
- Coupon validation system
- Usage tracking
- Admin-controlled availability

### 📢 Announcements
- System-wide announcements
- Admin announcement creation
- Real-time updates
- Priority messaging

### 👥 User Management
- User profile management
- Member role assignments
- Admin member management
- Activity logging

### 📊 Admin Dashboard
- Comprehensive statistics
- User management
- System monitoring
- Data analytics

## 🛠️ Technology Stack

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB
- **Authentication**: Firebase Admin SDK
- **ODM**: Native MongoDB Driver

### Security
- Firebase Authentication
- JWT Token Validation
- Role-based Access Control
- Input Validation
- CORS Configuration

### Tools & Libraries
- **dotenv**: Environment variable management
- **cors**: Cross-origin resource sharing
- **express**: Web framework
- **mongodb**: Database driver
- **firebase-admin**: Authentication service

## 🔗 API Endpoints

### 🔧 Client-Side Configuration

The frontend application uses environment variables to configure API endpoints:

```javascript
// Frontend uses this pattern for all API calls:
const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const response = await axios.get(`${baseURL}/api/endpoint`);
```

**Environment Configuration:**
- **Production**: Set `VITE_API_BASE_URL=https://build-nest-server.vercel.app` in `.env.local`
- **Development**: Remove or comment out `VITE_API_BASE_URL` to use `http://localhost:5000`

### Authentication Routes (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/save-user` | Save user after Firebase auth | No |
| POST | `/password-changed` | Log password changes | Yes |
| POST | `/register` | Create user profile | Yes |
| GET | `/profile` | Get current user profile | Yes |
| PUT | `/profile` | Update user profile | Yes |

### User Routes (`/api/users`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/:uid` | Get user by UID | No |

### Apartment Routes (`/api/apartments`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/` | Get all apartments (paginated) | No |
| GET | `/:id` | Get apartment by ID | No |
| POST | `/` | Create new apartment | Admin |
| PATCH | `/:id` | Update apartment | Admin |
| DELETE | `/:id` | Delete apartment | Admin |

### Agreement Routes (`/api/agreements`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/` | Create agreement application | Yes |
| GET | `/my` | Get user's agreements | Yes |
| GET | `/user/:email` | Get user agreements by email | Admin |
| GET | `/` | Get all agreements | Admin |
| PATCH | `/:id` | Update agreement status | Admin |

### Announcement Routes (`/api/announcements`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/` | Get all announcements | No |
| POST | `/` | Create announcement | Admin |

### Coupon Routes (`/api/coupons`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/` | Get all coupons | Yes |
| POST | `/` | Create coupon | Admin |
| PATCH | `/:id` | Update coupon availability | Admin |
| POST | `/validate` | Validate coupon code | Yes |

### Payment Routes (`/api/payments`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/` | Create payment | Member |
| GET | `/my` | Get payment history | Member |

### Admin Routes (`/api/admin`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/stats` | Get admin statistics | Admin |

### Member Management Routes (`/api/members`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/` | Get all members | Admin |
| PATCH | `/:email/remove` | Remove member | Admin |

## 📦 Installation

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- Firebase project with Admin SDK

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/Programming-Hero-Web-Course4/b11a12-server-side-TanmoyDhar1077.git
   cd build-nest-server
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Add Firebase credentials**
   ```bash
   # Place your Firebase admin-key.json in the root directory
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

## 🔧 Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/BuildNest?retryWrites=true&w=majority

# Firebase Admin SDK Configuration
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_PRIVATE_KEY_ID=your-private-key-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour-private-key-here\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=your-firebase-client-email
FIREBASE_CLIENT_ID=your-firebase-client-id
FIREBASE_AUTH_URI=https://accounts.google.com/o/oauth2/auth
FIREBASE_TOKEN_URI=https://oauth2.googleapis.com/token
FIREBASE_AUTH_PROVIDER_X509_CERT_URL=https://www.googleapis.com/oauth2/v1/certs
FIREBASE_CLIENT_X509_CERT_URL=your-client-x509-cert-url
FIREBASE_UNIVERSE_DOMAIN=googleapis.com

# CORS Configuration
CORS_ORIGIN=*
```

### Firebase Setup

**🔥 Environment Variables Approach (Recommended)**

The application now uses environment variables for Firebase configuration instead of the `admin-key.json` file for better security:

1. **Create a Firebase project**
2. **Enable Authentication**
3. **Generate Admin SDK private key**
4. **Copy credentials to your `.env` file**

**Benefits of Environment Variables:**
- ✅ **Security**: Credentials not stored in code repository
- ✅ **Flexibility**: Easy to change between environments
- ✅ **Deployment**: Works seamlessly with cloud platforms
- ✅ **Team Collaboration**: No sensitive files to share

**Note**: The `admin-key.json` file is now optional and has been replaced with environment variable configuration.

## 🚀 Usage

### Starting the Server

```bash
# Development mode with auto-restart
npm run dev

# Production mode
npm start
```

### API Testing

Use tools like Postman or curl to test the API:

```bash
# Health check
curl https://build-nest-server.vercel.app/api/health

# Get all apartments
curl https://build-nest-server.vercel.app/api/apartments

# Create user (requires auth token)
curl -X POST https://build-nest-server.vercel.app/api/auth/register \
  -H "Authorization: Bearer YOUR_FIREBASE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"role": "user"}'

# For local development, use:
# curl http://localhost:5000/api/health
# curl http://localhost:5000/api/apartments
# curl -X POST http://localhost:5000/api/auth/register ...
```

## 🗄️ Database Schema

### Collections

#### Users Collection
```javascript
{
  _id: ObjectId,
  uid: String,              // Firebase UID
  email: String,
  name: String,
  photoURL: String,
  role: String,             // 'user', 'member', 'admin'
  createdAt: Date,
  updatedAt: Date,
  agreementAcceptDate: Date,
  apartmentInfo: {
    floor: String,
    block: String,
    roomNo: String
  },
  lastPasswordChange: Date
}
```

#### Apartments Collection
```javascript
{
  _id: ObjectId,
  floorNo: String,
  blockName: String,
  apartmentNo: String,
  rent: Number,
  image: String,
  createdAt: Date,
  updatedAt: Date,
  createdBy: String         // Admin UID
}
```

#### Agreements Collection
```javascript
{
  _id: ObjectId,
  userId: String,
  userName: String,
  userEmail: String,
  floorNo: String,
  blockName: String,
  apartmentNo: String,
  rent: Number,
  status: String,           // 'pending', 'approved', 'rejected'
  createdAt: Date,
  updatedAt: Date,
  reviewedBy: String,
  reviewedAt: Date
}
```

#### Payments Collection
```javascript
{
  _id: ObjectId,
  userId: String,
  userEmail: String,
  userName: String,
  floor: String,
  block: String,
  apartmentNo: String,
  month: String,
  originalRent: Number,
  finalRent: Number,
  couponApplied: Object,
  status: String,
  createdAt: Date
}
```

#### Coupons Collection
```javascript
{
  _id: ObjectId,
  couponCode: String,
  discountPercentage: Number,
  description: String,
  isAvailable: Boolean,
  createdBy: String,
  createdAt: Date,
  updatedAt: Date
}
```

#### Announcements Collection
```javascript
{
  _id: ObjectId,
  title: String,
  description: String,
  createdBy: String,
  createdAt: Date,
  updatedAt: Date
}
```

## 🔐 Authentication

### Firebase Integration

The system uses Firebase Authentication for secure user management:

1. **User Registration**: Users sign up through Firebase
2. **Token Validation**: Each request validates Firebase ID tokens
3. **Role Assignment**: Users get roles (user/member/admin)
4. **Protected Routes**: Middleware validates tokens and roles

### Role-Based Access Control

- **User**: Basic access, can view apartments and apply for agreements
- **Member**: User + payment capabilities, apartment residents
- **Admin**: Full system access, can manage all resources

### Authentication Flow

```javascript
// Example protected route usage
app.get('/api/protected', authenticateUser, (req, res) => {
  // req.user contains authenticated user data
  res.json({ message: 'Access granted', user: req.user });
});

// Admin-only route
app.get('/api/admin-only', authenticateUser, requireAdmin, (req, res) => {
  // Only admins can access this route
});
```

## 📈 API Response Format

### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    // Response data
  }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message (development only)"
}
```

### Pagination Response
```json
{
  "success": true,
  "data": {
    "items": [...],
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 50,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

## 🚀 Deployment

### Vercel Deployment

1. **Install Vercel CLI**
   ```bash
   npm install -g vercel
   ```

2. **Configure vercel.json**
   ```json
   {
     "version": 2,
     "builds": [
       {
         "src": "index.js",
         "use": "@vercel/node"
       }
     ],
     "routes": [
       {
         "src": "/(.*)",
         "dest": "/index.js"
       }
     ]
   }
   ```

3. **Deploy**
   ```bash
   vercel --prod
   ```

### Environment Variables for Production

Set these in your deployment platform:

- `MONGODB_URI`: Production MongoDB connection string
- `NODE_ENV`: Set to `production`
- `PORT`: Usually handled by the platform
- Firebase credentials: Upload `admin-key.json` or use environment variables

### Performance Optimization

- Enable MongoDB indexes for frequently queried fields
- Use connection pooling
- Implement caching for static data
- Compress responses
- Use CDN for static assets

## 🔍 Monitoring & Logging

### Health Check Endpoint

```javascript
GET /api/health
```

Response:
```json
{
  "success": true,
  "message": "Server is healthy",
  "timestamp": "2025-01-28T10:30:00.000Z",
  "database": "connected"
}
```

### Error Logging

The application logs errors for debugging:

- Authentication failures
- Database connection issues
- Validation errors
- Server errors

## 🧪 Testing

### Manual Testing

Use the provided endpoints to test functionality:

1. **User Registration Flow**
2. **Apartment Management**
3. **Agreement Processing**
4. **Payment System**
5. **Admin Operations**

### API Testing with Postman

Import the provided Postman collection for comprehensive API testing.

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/amazing-feature
   ```
3. **Commit your changes**
   ```bash
   git commit -m 'Add some amazing feature'
   ```
4. **Push to the branch**
   ```bash
   git push origin feature/amazing-feature
   ```
5. **Open a Pull Request**

### Development Guidelines

- Follow RESTful API conventions
- Use meaningful commit messages
- Add error handling for all operations
- Validate input data
- Document new endpoints
- Test thoroughly before submitting

## 📄 License

This project is making for learning purpose - see the [LICENSE](LICENSE) file for details.

## 👨‍💻 Author

**Your Name**
- GitHub: [GitHub](https://github.com/TanmoyDhar1077)
- LinkedIn: [LinkedIn](https://linkedin.com/in/tanmoy-dhar-ripon-6126922ba)
- Email: tanmoydhar1077@gmail.com

## 🙏 Acknowledgments

- Firebase for authentication services
- MongoDB for database solutions
- Express.js community for the robust framework
- Node.js for the runtime environment

## 📞 Support

If you have any questions or need help with the project:

1. **Check the documentation** first
2. **Search existing issues** on GitHub
3. **Create a new issue** with detailed information
4. **Contact the maintainer** via email

---

**⭐ Star this repository if you found it helpful!**