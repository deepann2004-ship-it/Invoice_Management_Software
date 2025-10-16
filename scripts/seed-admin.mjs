import mongoose from "mongoose"
import bcrypt from "bcryptjs"
import dotenv from "dotenv"
import { fileURLToPath } from 'url';
import path from 'path';

// Get the current directory name in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const MONGODB_URI = process.env.MONGODB_URI
if (!MONGODB_URI) {
  console.log("Missing MONGODB_URI")
  process.exit(1)
}

const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  passwordHash: String,
  role: { type: String, enum: ["admin", "tl", "employee"] },
})
const User = mongoose.models.User || mongoose.model("User", UserSchema)

async function createOrUpdateUser(email, name, password, role) {
  const existing = await User.findOne({ email });
  const passwordHash = await bcrypt.hash(password, 10);
  
  if (existing) {
    // Update existing user
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = role;
    await existing.save();
    console.log(`[v0] ${role} updated:`, email);
  } else {
    // Create new user
    await User.create({ name, email, passwordHash, role });
    console.log(`[v0] ${role} created:`, email);
  }
}

async function main() {
  try {
    await mongoose.connect(MONGODB_URI);
    
    // Create admin user
    await createOrUpdateUser(
      process.env.ADMIN_EMAIL || "admin@example.com",
      process.env.ADMIN_NAME || "Admin User",
      process.env.ADMIN_PASSWORD || "Admin123!",
      "admin"
    );

    // Create TL user
    await createOrUpdateUser(
      "tl@example.com",
      "Team Lead",
      "Tl@12345",
      "tl"
    );

    // Create Employee user
    await createOrUpdateUser(
      "employee@example.com",
      "Employee User",
      "Employee@123",
      "employee"
    );

    console.log("\nYou can now log in with the following accounts:");
    console.log("Admin: admin@example.com / Admin123!");
    console.log("Team Lead: tl@example.com / Tl@12345");
    console.log("Employee: employee@example.com / Employee@123\n");
    
    process.exit(0);
  } catch (error) {
    console.error("Error seeding users:", error);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
