require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/user");

async function setup() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email) || !password || password.length < 12) {
    throw new Error("Invalid setup configuration");
  }
  await mongoose.connect(process.env.MONGO_URI);
  const result = await User.updateOne(
    { email },
    {
      $setOnInsert: { email, password: await bcrypt.hash(password, 12), role: "admin" },
    },
    { upsert: true }
  );
  console.log(result.upsertedCount ? "Admin created" : "Existing account left unchanged");
}

setup()
  .catch(() => {
    console.error("Check ADMIN_EMAIL, ADMIN_PASSWORD (12+ characters) and database configuration.");
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
