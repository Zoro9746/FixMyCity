import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const CAT_ICONS = {
  pothole: "🕳️", streetlight: "💡", garbage: "🗑️",
  water_leakage: "💧", fallen_tree: "🌳",
  illegal_construction: "🏚️", other: "📌",
};

export default function IssueCard({ issue, onUpvote, onAssign, basePath = "" }) {
  const { user } = useAuth();
  const voted = issue.upvotes?.includes(user?._id);

  const statusClass = `status-${issue.status}`;

  return (
    <div className="card hover:shadow-md transition-shadow duration-200 fade-in">
      {issue.photos?.[0] && (
        <img src={issue.photos[0]} alt={issue.title}
          className="w-full h-40 object-cover" />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">{CAT_ICONS[issue.category] || "📌"}</span>
            <Link to={`${basePath}/issue/${issue._id}`}
              className="font-semibold text-slate-800 hover:text-sky-600 transition-colors line-clamp-1">
              {issue.title}
            </Link>
          </div>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${statusClass}`}>
            {issue.status.replace("_", " ")}
          </span>
        </div>

        <p className="text-xs text-slate-500 mb-1">📍 {issue.address}</p>
        <p className="text-xs text-slate-400 mb-3">
          by {issue.reportedBy?.name} · {new Date(issue.createdAt).toLocaleDateString()}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onUpvote && (
              <button onClick={() => onUpvote(issue._id)}
                className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-all
                  ${voted
                    ? "bg-sky-100 text-sky-700 border border-sky-200"
                    : "bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-sky-600"}`}>
                👍 {issue.upvoteCount}
              </button>
            )}
            <span className="text-xs text-slate-400">⚡ {issue.priority}</span>
          </div>
          {onAssign && issue.status === "pending" && (
            <button onClick={() => onAssign(issue)}
              className="text-xs bg-violet-600 hover:bg-violet-700 text-white px-3 py-1.5 rounded-lg transition-colors">
              Assign →
            </button>
          )}
          {issue.assignedTo && (
            <span className="text-xs text-slate-500 flex items-center gap-1">
              👷 {issue.assignedTo.name?.split(" ")[0]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
