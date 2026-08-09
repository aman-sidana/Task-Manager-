const userModel = require("../Model/userModel");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const secretKey = process.env.SECRET_KEY;

exports.signup = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const existUser = await userModel.findOne({ email });
    if (existUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);

    const newUser = await userModel.create({
      name,
      email,
      password: hash,
      role: role || "user"
    });

    const token = jwt.sign(
      { email: newUser.email, id: newUser._id, role: newUser.role },
      secretKey,
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      message: "User signed up successfully",
      token,
      user: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.log("Signup Error:", error);
    return res.status(500).json({ message: "Server Side Error" });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { email: user.email, id: user._id, role: user.role },
      secretKey,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      message: "Login Successful",
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.log("Login Error:", error);
    return res.status(500).json({ message: "Server Side Error" });
  }
};

exports.forgetpassword = async (req, res) => {
  try {
    const { email, newpassword, confirmpassword } = req.body;
    if (!email || !newpassword || !confirmpassword) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (newpassword !== confirmpassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(newpassword, salt);

    user.password = hash;
    await user.save();

    return res.status(200).json({
      message: "Password changed successfully"
    });
  } catch (error) {
    console.log("Forget Password Error:", error);
    return res.status(500).json({ message: "Server Side Error" });
  }
};