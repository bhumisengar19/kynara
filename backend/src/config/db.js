import dns from "dns";
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI;
    console.log("MONGO_URI:", uri ? "FOUND ✅" : "MISSING ❌");

    if (uri?.startsWith("mongodb+srv://")) {
      // Avoid Node c-ares defaulting to 127.0.0.1 on Windows for SRV lookups.
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }

    await mongoose.connect(uri, { dbName: 'kynara' });
    console.log("✅ MongoDB connected");
  } catch (error) {
    console.error("❌ MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

export default connectDB;
