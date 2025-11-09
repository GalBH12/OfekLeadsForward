import useQuestionBank from "../hooks/useQuestionBank";

export default function QuizPage() {
  const { items: questions, loading, error, refresh } = useQuestionBank("question_bank_miktzohi", 30000);

  if (loading) return <div>טוען שאלות…</div>;
  if (error) return <div>שגיאה: {error}</div>;
  if (!questions || questions.length === 0) return <div>אין שאלות</div>;

  return (
    <div>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={refresh}>רענן שאלות</button>
      </div>

      {/* השתמש ב־questions כאן במקום ה‑import הישן */}
      {/* לדוגמה: render first question */}
      <div>{JSON.stringify(questions[0])}</div>
    </div>
  );
}