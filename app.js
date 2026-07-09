const nodemailer = require("nodemailer");
const otpStore = {};

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});
const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

const client = new MongoClient(process.env.MONGO_URI);
// Register User

app.post("/register", async (req, res) => {
try {
  console.log("Register Request:", req.body);
const { name, email, password } = req.body;

const db = client.db("MARCHUB");

const existingUser = await db.collection("users").findOne({
  email: email
});

if (existingUser) {
  return res.status(409).json({
    success: false,
    message: "Email already registered"
  });
}

await db.collection("users").insertOne({
  name,
  email,
  password, // For production, hash passwords before storing
  createdAt: new Date()
});

res.json({
  success: true,
  message: "Registration successful"
});

} catch (err) {
console.error(err);

res.status(500).json({
  success: false,
  message: "Registration failed"
});

}
});
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const db = client.db("MARCHUB");

    const user = await db.collection("users").findOne({
      email,
      password
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    res.json({
      success: true,
      user: {
        name: user.name,
        email: user.email
      }
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      success: false,
      message: "Login failed"
    });
  }
});
app.post("/check-user", async (req, res) => {
  try {

    const { email } = req.body;

    const db = client.db("MARCHUB");

    const user = await db.collection("users").findOne({ email });

    if (!user) {
      return res.json({
        success: false,
        message: "User not found"
      });
    }

    res.json({
      success: true,
      message: "User found"
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      success: false,
      message: "Server error"
    });

  }
});
  app.post("/reset-password", async (req, res) => {
  try {

    const { email, password } = req.body;

    const db = client.db("MARCHUB");

    const result = await db.collection("users").updateOne(
      { email },
      {
        $set: {
          password: password
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.json({
        success: false,
        message: "User not found"
      });
    }

    res.json({
      success: true,
      message: "Password updated successfully"
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      success: false,
      message: "Password reset failed"
    });

  }
});

app.post("/enroll", async (req, res) => {
  try {
    const db = client.db("MARCHUB");

    const { name, email, phone, course } = req.body;

    // Check if already enrolled in same course
    const existingEnrollment = await db.collection("enrollments").findOne({
      email: email,
      course: course
    });

    if (existingEnrollment) {
      return res.status(409).json({
        success: false,
        message: "You have already registered for this course"
      });
    }

    // Save new enrollment
    await db.collection("enrollments").insertOne({
      name,
      email,
      phone,
      course,
      enrolledAt: new Date()
    });

    res.json({
      success: true,
      message: "Enrollment saved"
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      success: false,
      message: "Error saving enrollment"
    });
  }
});
app.post("/send-otp", async (req, res) => {

    const { email } = req.body;

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    otpStore[email] = otp;

    await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "MarcHub Password Reset OTP",
        html: `
            <h2>MarcHub</h2>
            <p>Your OTP is:</p>
            <h1>${otp}</h1>
            <p>This OTP is valid for 10 minutes.</p>
        `
    });

    res.json({
        success: true
    });

});
app.post("/verify-otp", (req, res) => {

    const { email, otp } = req.body;

    if (otpStore[email] !== otp) {
        return res.json({
            success: false,
            message: "Invalid OTP"
        });
    }

    delete otpStore[email];

    res.json({
        success: true
    });

});
async function connectDB() {
  try {
    await client.connect();
    console.log("MongoDB Connected");
  } catch (err) {
    console.error("MongoDB Connection Error:", err);
  }
}

connectDB();
app.get("/", (req, res) => {
    res.send("MarcHub Backend Running");
});
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Server running on port", PORT);
});