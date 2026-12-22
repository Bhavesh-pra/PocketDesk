import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import API from "../services/api";

interface Todo {
  _id: string;
  text: string;
  scheduledTime: string;
  completed: boolean;
  priority: "low" | "medium" | "high";
}

export default function TodoPage() {
  const navigate = useNavigate();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const [timeInput, setTimeInput] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [now, setNow] = useState(new Date());
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  // Live clock (for countdown)
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Load todos
  const loadTodos = async () => {
    try {
      const res = await API.get("/todo/list");

      const sorted = res.data.sort(
        (a: Todo, b: Todo) =>
          new Date(a.scheduledTime).getTime() -
          new Date(b.scheduledTime).getTime()
      );

      setTodos(sorted);
    } catch {
      console.log("Failed to load todos");
    }
  };

  useEffect(() => {
    (async () => {
      await loadTodos();
    })();
  }, []);

  // Create todo
  const createTodo = async () => {
    if (!text.trim() || !date || !timeInput) return;

    try {
      const scheduledTime = `${date}T${timeInput}`;

      await API.post("/todo/create", {
        text,
        scheduledTime: new Date(scheduledTime).toISOString(),
        priority,
      });

      setText("");
      setDate("");
      setTimeInput("");
      setPriority("medium");

      loadTodos();
    } catch {
      console.error("Create failed:");
    }
  };

  // Toggle
  const toggleTodo = async (id: string) => {
    const previous = [...todos];

    setTodos((prev) =>
      prev.map((t) =>
        t._id === id ? { ...t, completed: !t.completed } : t
      )
    );

    try {
      const res = await API.patch(`/todo/${id}/toggle`);
      const updated = res.data;

      setTodos((prev) =>
        prev.map((t) =>
          t._id === id ? { ...t, completed: updated.completed } : t
        )
      );
    } catch {
      setTodos(previous);
    }
  };

  // Delete
  const deleteTodo = async (id: string) => {
    try {
      await API.delete(`/todo/${id}`);
      loadTodos();
    } catch {
      console.error("Delete todo failed");
    }
  };

  // Grouping (FIXED)
  const groupTodos = () => {
    const todayStr = now.toDateString();

    const overdue: Todo[] = [];
    const today: Todo[] = [];
    const upcoming: Todo[] = [];

    todos.forEach((todo) => {
      if (todo.completed) return;

      const taskDate = new Date(todo.scheduledTime);
      const isToday = taskDate.toDateString() === todayStr;

      if (isToday) {
        today.push(todo);
      } else if (taskDate < now) {
        overdue.push(todo);
      } else {
        upcoming.push(todo);
      }
    });

    return { overdue, today, upcoming };
  };

  const { overdue, today, upcoming } = groupTodos();

  return (
    <div className="space-y-8 text-[#141824]">

      {/* Header */}
      <div>
        <button
          onClick={() => navigate("/home")}
          className="flex items-center gap-2 text-[#5A6275] hover:text-[#141824] transition-colors mb-4 group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm font-medium">Back to Home</span>
        </button>

        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141824]">To-Do List</h1>
      </div>

      {/* ADD TASK */}
      <div className="bg-white border border-[#E4E1D8] rounded-2xl p-6 space-y-4 shadow-paper">

        <input
          type="text"
          placeholder="What do you want to do?"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2.5 text-sm text-[#141824] placeholder-[#5A6275]/60 focus:bg-white focus:border-[#2347D9] focus:outline-none transition"
        />

        <div className="flex flex-wrap gap-3">

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="flex-1 min-w-[140px] bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2 text-sm text-[#141824] focus:bg-white focus:border-[#2347D9] focus:outline-none"
          />

          <input
            type="time"
            value={timeInput}
            onChange={(e) => setTimeInput(e.target.value)}
            className="flex-1 min-w-[120px] bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2 text-sm text-[#141824] focus:bg-white focus:border-[#2347D9] focus:outline-none"
          />

          <select
            value={priority}
            onChange={(e) =>
              setPriority(e.target.value as "low" | "medium" | "high")
            }
            className="bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2 text-sm text-[#141824] focus:bg-white focus:border-[#2347D9] focus:outline-none"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>

        </div>

        <button
          onClick={createTodo}
          disabled={!text.trim() || !date || !timeInput}
          className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm ${
            !text.trim() || !date || !timeInput
              ? "bg-[#EFECE4] text-[#5A6275] cursor-not-allowed"
              : "bg-[#2347D9] hover:bg-[#1B38B3] text-white"
          }`}
        >
          Add Task
        </button>

      </div>

      {/* LIST */}
      <div className="space-y-6">

        {overdue.length > 0 && (
          <Section
            title="Overdue"
            color="text-[#E85D3F]"
            todos={overdue}
            {...{ toggleTodo, deleteTodo, now, confirmingDelete, setConfirmingDelete }}
          />
        )}

        {today.length > 0 && (
          <Section
            title="Today"
            color="text-[#2347D9]"
            todos={today}
            {...{ toggleTodo, deleteTodo, now, confirmingDelete, setConfirmingDelete }}
          />
        )}

        {upcoming.length > 0 && (
          <Section
            title="Upcoming"
            color="text-[#141824]"
            todos={upcoming}
            {...{ toggleTodo, deleteTodo, now, confirmingDelete, setConfirmingDelete }}
          />
        )}

        {todos.some((t) => t.completed) && (
          <Section
            title="Completed"
            color="text-[#0F766E]"
            todos={todos.filter((t) => t.completed)}
            {...{ toggleTodo, deleteTodo, now, confirmingDelete, setConfirmingDelete }}
          />
        )}

      </div>
    </div>
  );
}

// SECTION
function Section({
  title,
  color,
  todos,
  toggleTodo,
  deleteTodo,
  now,
  confirmingDelete,
  setConfirmingDelete,
}: {
  title: string;
  color: string;
  todos: Todo[];
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  now: Date;
  confirmingDelete: string | null;
  setConfirmingDelete: (id: string | null) => void;
}) {
  const sorted = [...todos].sort(
    (a, b) =>
      new Date(a.scheduledTime).getTime() -
      new Date(b.scheduledTime).getTime()
  );

  return (
    <div className="space-y-3">
      <h2 className={`text-sm ${color}`}>{title}</h2>

      {sorted.map((todo) => (
        <TodoItem
          key={todo._id}
          {...{ todo, toggleTodo, deleteTodo, now, confirmingDelete, setConfirmingDelete }}
        />
      ))}
    </div>
  );
}

// ITEM
function TodoItem({
  todo,
  toggleTodo,
  deleteTodo,
  now,
  confirmingDelete,
  setConfirmingDelete,
}: {
  todo: Todo;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  now: Date;
  confirmingDelete: string | null;
  setConfirmingDelete: (id: string | null) => void;
}) {
  const taskDate = new Date(todo.scheduledTime);
  const diff = taskDate.getTime() - now.getTime();

  const timeText =
    diff <= 0
      ? "Overdue"
      : diff < 60000 ? "Due in " + Math.ceil(diff / 1000) + "s"
      : diff < 3600000
      ? `Due in ${Math.floor(diff / 60000)}m`
      : `Due in ${Math.floor(diff / 3600000)}h`;

  const isUrgent = !todo.completed && diff < 2 * 60 * 60 * 1000;
  const isVeryUrgent = !todo.completed && diff < 30 * 60 * 1000;

  return (
    <div className="flex justify-between items-center bg-white border border-[#E4E1D8] rounded-xl px-4 py-3.5 hover:border-[#2347D9]/40 transition shadow-paper">

      <div className="flex items-start gap-3.5">

        <input
          type="checkbox"
          checked={todo.completed}
          onChange={() => toggleTodo(todo._id)}
          className="w-4 h-4 mt-1 accent-[#2347D9] rounded"
        />

        <div>

          {/* PRIORITY */}
          <div className="text-xs font-mono font-medium mb-0.5">
            {todo.priority === "high" && <span className="text-[#E85D3F]">● High</span>}
            {todo.priority === "medium" && <span className="text-[#2347D9]">● Medium</span>}
            {todo.priority === "low" && <span className="text-[#5A6275]">● Low</span>}
          </div>

          <div
            className={`text-sm font-medium ${
              todo.completed
                ? "line-through text-[#5A6275] opacity-60"
                : isUrgent
                ? "text-[#E85D3F]"
                : "text-[#141824]"
            }`}
          >
            {todo.text}
          </div>

          <div className="text-xs font-mono text-[#5A6275] flex flex-wrap gap-2 mt-0.5">
            <span>{taskDate.toLocaleString()}</span>

            {!todo.completed && (
              <span
                className={
                  timeText === "Overdue"
                    ? "text-[#E85D3F] font-semibold"
                    : isVeryUrgent
                    ? "text-[#E85D3F] font-semibold"
                    : "text-[#2347D9]"
                }
              >
                • {timeText}
              </span>
            )}
          </div>

        </div>
      </div>

      <div className="flex items-center gap-2">
        {confirmingDelete === todo._id ? (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                deleteTodo(todo._id);
                setConfirmingDelete(null);
              }}
              className="px-2.5 py-1 text-[11px] bg-[#E85D3F] hover:bg-[#D14B2E] text-white rounded-md transition-colors font-semibold"
            >
              Confirm
            </button>
            <button
              onClick={() => setConfirmingDelete(null)}
              className="p-1 hover:bg-[#EFECE4] text-[#5A6275] rounded-md transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmingDelete(todo._id)}
            className="text-[#5A6275] hover:text-[#E85D3F] p-2 rounded-lg hover:bg-[#FEF1EE] transition-colors flex items-center justify-center group/del"
            title="Delete Task"
          >
            <Trash2 size={14} className="group-hover/del:scale-110 transition-transform" />
          </button>
        )}
      </div>
    </div>
  );
}