const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000, // Fail fast in 5s if MongoDB is down
            socketTimeoutMS: 45000          // Close inactive sockets after 45s
        });

        console.log("MongoDB Connected Successfully");
    } catch (error) {
        console.log("MongoDB Connection Failed");
        console.error(error.name);

        throw new Error("Database connection failed");
    }
};

module.exports = connectDB;