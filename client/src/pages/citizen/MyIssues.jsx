import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { issueAPI } from "../../services/api";
import IssueCard from "../../components/common/IssueCard";
import { useSocket } from "../../context/SocketContext";

const FILTERS = ["all", "pending", "assigned", "in_progress", "resolved"];
const PAGE_SIZE = 10;

export default function MyIssues() {
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [issues, setIssues]   = useState([]);
  const [filter, setFilter]   = useState("all");
  const [loading, setLoading] = useState(true);
  const [page, setPage]       = useState(1);
  const [total, setTotal]     = useState(0);
  const [deleting, setDeleting] = useState(null); // #14

  const fetchIssues = async (p = page, f = filter) => {
    setLoading(true);
    try {
      const params = { myIssues: true, page: p, limit: PAGE_SIZE };
      if (f !== "all") params.status = f;
      const { data } = await issueAPI.getAll(params);
      setIssues(data.issues);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchIssues(1, filter); setPage(1); }, [filter]);

  useEffect(() => {
    if (!socket) return;
    const handler = ({ issueId, status }) =>
      setIssues((prev) => prev.map((i) => i._id === issueId ? { ...i, status } : i));
    socket.on("issue:statusUpdate", handler);
    return () => socket.off("issue:statusUpdate", handler);
  }, [socket]);

  const handleUpvote = async (id) => {
    const { data } = await issueAPI.upvote(id);
    setIssues((prev) => prev.map((i) => i._id === id ? { ...i, upvoteCount: data.upvoteCount } : i));
  };

  // #14 Delete own pending issue
  const handleDelete = async (id) => {
    if (!window.confirm("Delete this issue? This cannot be undone.")) return;
    setDeleting(id);
    try {
      await issueAPI.delete(id);
      setIssues((prev) => prev.filter((i) => i._id !== id));
      setTotal((t) => t - 1);
    } catch (err) {
      alert(err.response?.data?.message || "Could not delete issue");
    } finally {
      setDeleting(null);
    }
  };

  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl text-slate-800">My Reports</h1>
          <p className="text-slate-500 text-sm mt-1">{total} issue{total !== 1 ? "s" : ""} reported</p>
        </div>
        <button onClick={() => navigate("/citizen/report")} className="btn-primary text-sm">
          + Report Issue
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition-all whitespace-nowrap
              ${filter === f ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
            {f === "all" ? "All" : f.replace("_", " ")}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="card h-48 animate-pulse bg-slate-100" />)}
        </div>
      ) : issues.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-4xl mb-3">📭</p>
          <p className="text-slate-500">No issues found</p>
          {filter === "all" && (
            <button onClick={() => navigate("/citizen/report")} className="text-sky-600 text-sm font-medium mt-2 inline-block">
              Report your first issue →
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            {issues.map((issue) => (
              <div key={issue._id} className="relative group">
                <IssueCard issue={issue} onUpvote={handleUpvote} basePath="/citizen" />
                {/* #14 Delete button for pending issues */}
                {issue.status === "pending" && (
                  <button
                    onClick={() => handleDelete(issue._id)}
                    disabled={deleting === issue._id}
                    className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-red-100 hover:bg-red-200 text-red-600 text-xs px-2 py-1 rounded-lg font-medium"
                  >
                    {deleting === issue._id ? "Deleting…" : "🗑 Delete"}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* #21 Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button onClick={() => { setPage(page - 1); fetchIssues(page - 1); }}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50">
                ← Prev
              </button>
              <span className="text-sm text-slate-500">Page {page} of {pages}</span>
              <button onClick={() => { setPage(page + 1); fetchIssues(page + 1); }}
                disabled={page === pages}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50">
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
