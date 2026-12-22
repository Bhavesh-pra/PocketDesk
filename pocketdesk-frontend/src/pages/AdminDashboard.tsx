import { useState, useEffect, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/auth";
import { useTheme } from "../context/ThemeContext";
import API from "../services/api";
import {
  Users,
  Database,
  Activity,
  TrendingUp,
  ShieldAlert,
  LogOut,
  Home,
  CheckCircle2,
  XCircle,
  Moon,
  Sun,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";

interface MetricStats {
  totalUsers: number;
  activeUsers: number;
  totalStorage: number;
  signups: { _id: string; count: number }[];
  distribution: { name: string; value: number }[];
}

interface UserData {
  _id: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLogin?: string;
  createdAt: string;
  assetCount: number;
}

export default function AdminDashboard() {
  const auth = useContext(AuthContext);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<MetricStats | null>(null);
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"overview" | "users">("overview");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [metricsRes, usersRes] = await Promise.all([
        API.get("/admin/metrics"),
        API.get("/admin/users"),
      ]);
      setMetrics(metricsRes.data);
      setUsers(usersRes.data);
    } catch {
      console.error("Dashboard fetch error:");
    } finally {
      setLoading(false);
    }
  };

  const toggleUserStatus = async (userId: string) => {
    try {
      await API.patch(`/admin/users/${userId}/toggle`);
      setUsers(users.map((u) => (u._id === userId ? { ...u, isActive: !u.isActive } : u)));
    } catch {
      console.error("Toggle error:");
    }
  };

  const COLORS = ["#2347D9", "#0F766E", "#E85D3F", "#84CC16"];
  const isDark = theme === "dark";
  const gridStroke = isDark ? "rgba(148, 163, 184, 0.14)" : "#E4E1D8";
  const axisStroke = isDark ? "#94A3B8" : "#5A6275";
  const tooltipStyle = {
    backgroundColor: isDark ? "#182238" : "#FFFFFF",
    border: isDark ? "1px solid rgba(148, 163, 184, 0.22)" : "1px solid #E4E1D8",
    borderRadius: "12px",
    color: isDark ? "#EEF2F8" : "#141824",
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-desk-grid">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-[#E4E1D8] border-t-[#2347D9]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-desk-grid text-[#141824] flex font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-[#EFECE4] border-r border-[#E4E1D8] flex flex-col p-5 space-y-8 sticky top-0 h-screen shrink-0">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 bg-[#2347D9] rounded-xl flex items-center justify-center shadow-sm">
              <ShieldAlert className="text-white w-5 h-5" />
            </div>
            <span className="font-serif text-lg font-semibold text-[#141824]">
              Pocket<span className="text-[#2347D9]">Admin</span>
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to Vellum light mode" : "Switch to Midnight Drafting Table dark mode"}
            className="p-1.5 rounded-lg bg-white border border-[#E4E1D8] text-[#5A6275] hover:text-[#141824] transition-colors"
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        <nav className="flex-1 space-y-1.5">
          <button
            onClick={() => setView("overview")}
            className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm transition-all ${
              view === "overview"
                ? "bg-white text-[#141824] font-semibold border border-[#E4E1D8] shadow-sm"
                : "text-[#5A6275] hover:bg-white/50 hover:text-[#141824]"
            }`}
          >
            <TrendingUp size={18} className={view === "overview" ? "text-[#2347D9]" : ""} />
            <span>Overview</span>
          </button>
          <button
            onClick={() => setView("users")}
            className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm transition-all ${
              view === "users"
                ? "bg-white text-[#141824] font-semibold border border-[#E4E1D8] shadow-sm"
                : "text-[#5A6275] hover:bg-white/50 hover:text-[#141824]"
            }`}
          >
            <Users size={18} className={view === "users" ? "text-[#2347D9]" : ""} />
            <span>User Management</span>
          </button>
        </nav>

        <div className="pt-6 border-t border-[#E4E1D8] space-y-1.5">
          <Link
            to="/home"
            className="flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm text-[#5A6275] hover:bg-white/60 hover:text-[#141824] transition-colors"
          >
            <Home size={18} />
            <span className="font-medium">Back to App</span>
          </Link>
          <button
            onClick={() => {
              auth?.logout();
              navigate("/");
            }}
            className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm text-[#E85D3F] hover:bg-[#FEF1EE] transition-colors"
          >
            <LogOut size={18} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 overflow-auto">
        {view === "overview" ? (
          <div className="space-y-8 max-w-6xl">
            {/* Header */}
            <div>
              <h1 className="font-serif text-3xl font-semibold text-[#141824] mb-1">Metrics Dashboard</h1>
              <p className="text-sm text-[#5A6275]">Real-time usage and engagement statistics</p>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white border border-[#E4E1D8] border-t-4 border-t-[#2347D9] p-6 rounded-xl shadow-paper">
                <div className="w-10 h-10 bg-[#EEF2FF] text-[#2347D9] rounded-xl flex items-center justify-center mb-4">
                  <Users size={20} />
                </div>
                <div className="font-serif text-3xl font-semibold text-[#141824] mb-1">{metrics?.totalUsers}</div>
                <div className="text-[#5A6275] text-xs font-medium">Total users registered</div>
              </div>

              <div className="bg-white border border-[#E4E1D8] border-t-4 border-t-[#0F766E] p-6 rounded-xl shadow-paper">
                <div className="w-10 h-10 bg-[#ECFDF5] text-[#0F766E] rounded-xl flex items-center justify-center mb-4">
                  <Activity size={20} />
                </div>
                <div className="font-serif text-3xl font-semibold text-[#141824] mb-1">{metrics?.activeUsers}</div>
                <div className="text-[#5A6275] text-xs font-medium">Active users (last 30 days)</div>
              </div>

              <div className="bg-white border border-[#E4E1D8] border-t-4 border-t-[#E85D3F] p-6 rounded-xl shadow-paper">
                <div className="w-10 h-10 bg-[#FEF1EE] text-[#E85D3F] rounded-xl flex items-center justify-center mb-4">
                  <Database size={20} />
                </div>
                <div className="font-serif text-3xl font-semibold text-[#141824] mb-1">
                  {formatFileSize(metrics?.totalStorage || 0)}
                </div>
                <div className="text-[#5A6275] text-xs font-medium">Total storage occupied</div>
              </div>

              <div className="bg-white border border-[#E4E1D8] border-t-4 border-t-[#141824] p-6 rounded-xl shadow-paper">
                <div className="w-10 h-10 bg-[#F4FBE0] text-[#141824] rounded-xl flex items-center justify-center mb-4">
                  <CheckCircle2 size={20} />
                </div>
                <div className="font-serif text-3xl font-semibold text-[#141824] mb-1">
                  {users.reduce((acc, u) => acc + u.assetCount, 0)}
                </div>
                <div className="text-[#5A6275] text-xs font-medium">Total assets stored</div>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Line Chart */}
              <div className="bg-white border border-[#E4E1D8] p-6 rounded-2xl shadow-paper">
                <h3 className="text-base font-semibold text-[#141824] mb-6 flex items-center space-x-2">
                  <TrendingUp size={18} className="text-[#2347D9]" />
                  <span>User Growth (Last 7 Days)</span>
                </h3>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={metrics?.signups}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="_id" stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="count"
                        stroke={isDark ? "#60A5FA" : "#2347D9"}
                        strokeWidth={3}
                        dot={{ r: 4, fill: isDark ? "#60A5FA" : "#2347D9" }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Pie Chart */}
              <div className="bg-white border border-[#E4E1D8] p-6 rounded-2xl shadow-paper">
                <h3 className="text-base font-semibold text-[#141824] mb-6 flex items-center space-x-2">
                  <Database size={18} className="text-[#0F766E]" />
                  <span>Content Distribution</span>
                </h3>
                <div className="h-[300px] flex">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={metrics?.distribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {metrics?.distribution.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="w-1/3 flex flex-col justify-center space-y-3">
                    {metrics?.distribution.map((entry, index) => (
                      <div key={entry.name} className="flex items-center space-x-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                        <span className="text-xs font-mono text-[#5A6275]">
                          {entry.name}: {entry.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-6xl">
            {/* Header */}
            <div className="mb-8">
              <h1 className="font-serif text-3xl font-semibold text-[#141824] mb-1">User Management</h1>
              <p className="text-sm text-[#5A6275]">View performance and manage accounts</p>
            </div>

            {/* Users Table */}
            <div className="bg-white border border-[#E4E1D8] rounded-2xl overflow-hidden shadow-paper">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-[#E4E1D8] bg-[#F7F6F2]/70">
                    <tr>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">User</th>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">Role</th>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">Assets</th>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">Joined</th>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">Last Login</th>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-xs font-mono font-semibold text-[#5A6275] uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E1D8]">
                    {users.map((user) => (
                      <tr key={user._id} className="hover:bg-[#F7F6F2]/60 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-[#EEF2FF] border border-[#2347D9]/20 flex items-center justify-center text-xs font-bold text-[#2347D9]">
                              {user.email[0].toUpperCase()}
                            </div>
                            <span className="text-sm font-medium text-[#141824]">{user.email}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2 py-1 rounded-md text-[10px] font-mono uppercase font-bold tracking-wider ${
                              user.role === "admin"
                                ? "bg-[#EEF2FF] text-[#2347D9]"
                                : "bg-[#EFECE4] text-[#5A6275]"
                            }`}
                          >
                            {user.role}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center text-[#5A6275] text-sm font-mono">
                            <Database size={14} className="mr-1.5" />
                            {user.assetCount}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm font-mono text-[#5A6275]">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm font-mono text-[#5A6275]">
                          {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : "Never"}
                        </td>
                        <td className="px-6 py-4">
                          <div className={`flex items-center space-x-1.5 ${user.isActive ? "text-[#0F766E]" : "text-[#E85D3F]"}`}>
                            {user.isActive ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                            <span className="text-sm font-medium">{user.isActive ? "Active" : "Banned"}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleUserStatus(user._id)}
                            disabled={user.email === auth?.email}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                              user.isActive
                                ? "bg-[#FEF1EE] text-[#E85D3F] hover:bg-[#E85D3F] hover:text-white"
                                : "bg-[#ECFDF5] text-[#0F766E] hover:bg-[#0F766E] hover:text-white"
                            } disabled:opacity-30 disabled:cursor-not-allowed`}
                          >
                            {user.isActive ? "Deactivate" : "Reactivate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
