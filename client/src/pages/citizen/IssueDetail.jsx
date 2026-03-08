import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { issueAPI } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";

const CAT_ICONS = {
  pothole: "🕳️", streetlight: "💡", garbage: "🗑️",
  water_leakage: "💧", fallen_tree: "🌳",
  illegal_construction: "🏚️", other: "📌",
};

export default function IssueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [issue, setIssue]     = useState(null);
  const [comments, setComments] = useState([]); // #17
  const [loading, setLoading]  = useState(true);
  const [comment, setComment]  = useState("");
  const [posting, setPosting]  = useState(false);

  useEffect(() => {
    issueAPI.getById(id)
      .then((r) => {
        setIssue(r.data);
        setComments(r.data.comments || []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Live comment updates via socket
  useEffect(() => {
    if (!socket) return;
    const handler = ({ issueId, comment: c }) => {
      if (issueId === id) setComments((prev) => [...prev, c]);
    };
    socket.on("issue:comment", handler);
    return () => socket.off("issue:comment", handler);
  }, [socket, id]);

  // #17 Post comment
  const submitComment = async () => {
    if (!comment.trim()) return;
    setPosting(true);
    try {
      const { data } = await issueAPI.addComment(id, comment);
      setComments((prev) => [...prev, data]);
      setComment("");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to post comment");
    } finally {
      setPosting(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!issue) return (
    <div className="text-center py-16">
      <p className="text-slate-500">Issue not found</p>
      <button onClick={() => navigate(-1)} className="btn-secondary mt-4">Go Back</button>
    </div>
  );

  const ROLE_COLORS = { admin: "bg-purple-100 text-purple-700", worker: "bg-sky-100 text-sky-700", citizen: "bg-slate-100 text-slate-600" };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 fade-in">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 text-sm">
        ← Back
      </button>

      <div className="card overflow-hidden mb-6">
        {/* Photos with lazy loading (#22) */}
        {issue.photos?.length > 0 && (
          <div className="flex gap-1 overflow-x-auto">
            {issue.photos.map((src, i) => (
              <img key={i} src={src} loading="lazy"
                className="h-52 object-cover flex-shrink-0 first:flex-1" />
            ))}
          </div>
        )}

        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{CAT_ICONS[issue.category]}</span>
              <h1 className="font-display text-2xl text-slate-800">{issue.title}</h1>
            </div>
            <span className={`text-sm font-medium px-3 py-1.5 rounded-full whitespace-nowrap status-${issue.status}`}>
              {issue.status.replace("_", " ")}
            </span>
          </div>

          <p className="text-slate-600 text-sm leading-relaxed mb-5">{issue.description}</p>

          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              ["📍 Address",  issue.address],
              ["🏷️ Category", issue.category.replace("_"," ")],
              ["⚡ Severity",  `${issue.severity}/5`],
              ["🎯 Priority",  issue.priority],
              ["👍 Upvotes",   issue.upvoteCount],
              ["📅 Reported",  new Date(issue.createdAt).toLocaleDateString()],
            ].map(([label, val]) => (
              <div key={label} className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400 mb-0.5">{label}</p>
                <p className="text-sm font-semibold text-slate-700 capitalize">{val}</p>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Reported by</span>
              <span className="font-medium text-slate-700">{issue.reportedBy?.name}</span>
            </div>
            {issue.assignedTo && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Assigned to</span>
                <span className="font-medium text-slate-700">👷 {issue.assignedTo.name} · {issue.assignedTo.phone}</span>
              </div>
            )}
            {issue.remarks && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <p className="text-xs text-emerald-600 font-semibold mb-1">Resolution Note</p>
                <p className="text-sm text-emerald-800">{issue.remarks}</p>
              </div>
            )}
            {issue.resolutionPhoto && (
              <div>
                <p className="text-xs text-slate-400 mb-1">Proof of Resolution</p>
                <img src={issue.resolutionPhoto} loading="lazy" className="rounded-xl w-full max-h-48 object-cover" />
              </div>
            )}
          </div>

          {user?.role === "worker" && issue.status !== "resolved" && (
            <button onClick={() => navigate(`/worker/update/${issue._id}`)}
              className="btn-primary w-full mt-5">
              Update Status
            </button>
          )}
        </div>
      </div>

      {/* #17 Comments section */}
      <div className="card p-6">
        <h2 className="font-semibold text-slate-700 mb-4">
          Activity & Comments
          <span className="ml-2 text-xs text-slate-400 font-normal">{comments.length} comment{comments.length !== 1 ? "s" : ""}</span>
        </h2>

        {comments.length === 0 ? (
          <p className="text-sm text-slate-400 mb-4">No comments yet. Be the first to add an update.</p>
        ) : (
          <div className="space-y-3 mb-5">
            {comments.map((c) => (
              <div key={c._id} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 font-bold text-xs flex-shrink-0">
                  {c.author?.name?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-slate-700">{c.author?.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[c.author?.role] || ""}`}>
                      {c.author?.role}
                    </span>
                    <span className="text-xs text-slate-400">{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3 py-2">{c.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Comment input */}
        <div className="flex gap-3">
          <textarea
            className="input resize-none flex-1 text-sm"
            rows={2}
            placeholder="Add a comment or update…"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
          />
          <button onClick={submitComment} disabled={posting || !comment.trim()}
            className="btn-primary text-sm px-4 self-end disabled:opacity-50">
            {posting ? "…" : "Post"}
          </button>
        </div>
      </div>
    </div>
  );
}
