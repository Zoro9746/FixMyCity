import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { issueAPI } from "../../services/api";
import { useSocket } from "../../context/SocketContext";

const CAT_ICONS = {
  pothole: "🕳️", streetlight: "💡", garbage: "🗑️",
  water_leakage: "💧", fallen_tree: "🌳",
  illegal_construction: "🏚️", other: "📌",
};

const STATUS_FILTER = ["all", "assigned", "in_progress", "resolved"];

export default function WorkerTasks() {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [tasks, setTasks]   = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchTasks = async () => {
    setLoading(true);
    const { data } = await issueAPI.getAll({ limit: 100 });
    setTasks(data.issues);
    setLoading(false);
  };

  useEffect(() => { fetchTasks(); }, []);

  useEffect(() => {
    if (!socket) return;
    socket.on("issue:assigned", fetchTasks);
    const onStatus = ({ issueId, status }) =>
      setTasks((prev) => prev.map((t) => t._id === issueId ? { ...t, status } : t));
    socket.on("issue:statusUpdate", onStatus);
    return () => {
      socket.off("issue:assigned", fetchTasks);
      socket.off("issue:statusUpdate", onStatus);
    };
  }, [socket]);

  const filtered = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  const completedCount  = tasks.filter(t => t.status === "resolved").length;
  const activeCount     = tasks.filter(t => ["assigned","in_progress"].includes(t.status)).length;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="font-display text-3xl text-slate-800">My Tasks</h1>
        <div className="flex items-center gap-4 mt-2">
          <span className="text-sm text-slate-500">{activeCount} active</span>
          <span className="text-slate-200">|</span>
          <span className="text-sm text-emerald-600 font-medium">{completedCount} completed</span>
        </div>
      </div>

      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {STATUS_FILTER.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all whitespace-nowrap
              ${filter === f ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
            {f === "all" ? `All (${tasks.length})` : `${f.replace("_"," ")} (${tasks.filter(t=>t.status===f).length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="card h-28 animate-pulse bg-slate-100" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-4xl mb-3">✅</p>
          <p>No tasks in this category</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => (
            <div key={task._id} className="card p-4 flex items-start gap-4 hover:shadow-md transition-shadow fade-in">
              {task.photos?.[0] ? (
                <img src={task.photos[0]} className="w-20 h-20 rounded-xl object-cover flex-shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-slate-100 flex items-center justify-center text-3xl flex-shrink-0">
                  {CAT_ICONS[task.category]}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="font-semibold text-slate-800 text-sm line-clamp-1">{task.title}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap status-${task.status}`}>
                    {task.status.replace("_"," ")}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-1">📍 {task.address}</p>
                <p className="text-xs text-slate-400 line-clamp-1">{task.description}</p>
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>⚡ Severity {task.severity}/5</span>
                    <span>📅 {new Date(task.createdAt).toLocaleDateString()}</span>
                  </div>
                  {task.status !== "resolved" && (
                    <button onClick={() => navigate(`/worker/update/${task._id}`)}
                      className="text-xs bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 rounded-lg transition-colors">
                      Update →
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
