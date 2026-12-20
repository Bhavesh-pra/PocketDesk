const User = require("../models/user");
const Pdf = require("../models/pdf");
const Image = require("../models/image");
const Video = require("../models/video");
const Note = require("../models/note");

// List all users
const getUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("email role isActive createdAt lastLogin lastLogout")
      .sort({ createdAt: -1 })
      .lean();
    const groups = await Promise.all(
      [Pdf, Image, Video, Note].map((Model) =>
        Model.aggregate([{ $group: { _id: "$userId", count: { $sum: 1 } } }])
      )
    );
    const counts = new Map();
    for (const row of groups.flat()) {
      const key = String(row._id);
      counts.set(key, (counts.get(key) || 0) + row.count);
    }
    const enrichedUsers = users.map((user) => ({
      ...user,
      assetCount: counts.get(String(user._id)) || 0,
    }));
    res.json(enrichedUsers);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ message: "Failed to fetch users" });
  }
};

// Toggle user active status
const toggleUserActive = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    // Don't allow deactivating self
    if (user._id.toString() === req.userId) {
      return res.status(400).json({ message: "You cannot deactivate yourself" });
    }

    user.isActive = !user.isActive;
    await user.save();
    res.json({
      message: `User ${user.isActive ? "activated" : "deactivated"}`,
      isActive: user.isActive,
    });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ message: "Update failed" });
  }
};

// Get Global Metrics
const getMetrics = async (req, res) => {
  try {
    // 1. Total Stats
    const totalUsers = await User.countDocuments();

    const now = new Date();
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
    const activeUsers = await User.countDocuments({ lastLogin: { $gte: thirtyDaysAgo } });

    // 2. Storage aggregation
    const stats = await Promise.all(
      [Pdf, Image, Video, Note].map((Model) =>
        Model.aggregate([{ $group: { _id: null, total: { $sum: "$size" }, count: { $sum: 1 } } }])
      )
    );
    const totalStorage = stats.reduce((sum, rows) => sum + (rows[0]?.total || 0), 0);
    // 3. Signup Trends (last 7 days)
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const signups = await User.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // 4. Content Distribution
    const distribution = ["PDFs", "Images", "Videos", "Notes"].map((name, i) => ({
      name,
      value: stats[i][0]?.count || 0,
    }));

    res.json({
      totalUsers,
      activeUsers,
      totalStorage,
      signups,
      distribution,
    });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ message: "Failed to fetch metrics" });
  }
};

module.exports = {
  getUsers,
  toggleUserActive,
  getMetrics,
};
