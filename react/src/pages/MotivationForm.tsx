/**
 * MotivationForm Component
 * -----------------------------------------------------
 * Renders a motivation questionnaire form for users.
 * Collects answers to a series of questions, including single-choice, multiple-choice, and free-text responses.
 * Validates multiple-choice questions to ensure 1-3 selections.
 * Handles form submission by sending answers to the API.
 * Displays success or error messages based on submission result.
 * Supports a callback on successful submission.
 */

import React, { useState } from "react";
import "../styles/MotivationForm.css";

// Define all question keys as a union type
type QuestionKey =
    | "question1"
    | "question2"
    | "question3"
    | "question4"
    | "question5"
    | "question6"
    | "question7"
    | "question8"
    | "question9"
    | "question10"
    | "question10Other";

interface Answers {
    question1: string;
    question2: string;
    question3: string;
    question4: string;
    question5: string[];
    question6: string;
    question7: string;
    question8: string;
    question9: string[];
    question10: string[];
    question10Other: string;
}

interface MotivationFormProps {
    onSuccess?: () => void;
}

const MotivationForm: React.FC<MotivationFormProps> = ({ onSuccess }) => {
    // State for all answers to the form questions
    const [answers, setAnswers] = useState<Answers>({
        question1: "",
        question2: "",
        question3: "",
        question4: "",
        question5: [],
        question6: "",
        question7: "",
        question8: "",
        question9: [],
        question10: [],
        question10Other: ""
    });
    // State for displaying feedback messages
    const [message, setMessage] = useState("");

    // Handles changes for input, select, and textarea fields
    const handleChange = (
        event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    ) => {
        const name = event.target.name as QuestionKey;
        setAnswers({ ...answers, [name]: event.target.value });
    };

    // Checkbox handler for multiple-choice questions
    const handleCheckbox = (question: QuestionKey, value: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
        const checked = event.target.checked;
        setAnswers(prev => {
            const arr = Array.isArray(prev[question]) ? prev[question] as string[] : [];
            if (checked) {
                if (arr.length < 3) {
                    return { ...prev, [question]: [...arr, value] };
                }
            } else {
                return { ...prev, [question]: arr.filter(v => v !== value) };
            }
            return prev;
        });
    };

    // Handles changes for the "Other" input in question 10
    const handleOtherChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setAnswers({ ...answers, question10Other: event.target.value });
    };

    // Handles form submission, validates answers, and sends data to the API
    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        // Validation: require 1-3 answers for each multiple-choice
        for (const q of ["question5", "question9", "question10"] as QuestionKey[]) {
            const arr = answers[q] as string[];
            if (!Array.isArray(arr) || arr.length < 1 || arr.length > 3) {
                setMessage("יש לבחור בין תשובה אחת לשלוש בכל שאלה מרובת בחירה.");
                return;
            }
        }
        try {
            const token = localStorage.getItem("token");
            const res = await fetch("/api/profile/motivation", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(answers),
                credentials: "include"
            });
            setMessage(res.ok ? "הטופס נשמר בהצלחה!" : "שגיאה בשמירת הטופס.");
            if (res.ok && onSuccess) {
                onSuccess();
            }
        } catch {
            setMessage("שגיאת רשת.");
        }
    };

    // Options for questions 6, 7, and 8
    const question6Options = [
        "כן, בהחלט",
        "כן, במידה מסויימת",
        "לא בטוח",
        "לא"
    ];

    const question7Options = [
        "במידה רבה מאוד",
        "במידה רבה",
        "במידה בינונית",
        "במידה נמוכה",
        "כלל ללא"
    ];

    const question8Options = [
        "בהחלט כן",
        "כנראה שכן",
        "אולי",
        "כנראה שלא",
        "בהחלט לא"
    ];

    /**
     * Renders the motivation form UI, including all questions,
     * input fields, validation, and feedback messages.
     */
    return (
        <div className="motivation-form-container">
            <form className="motivation-form" onSubmit={handleSubmit}>
                <h2 className="motivation-form-title">טופס מוטיבציה</h2>

                {/* Question 1 */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label" htmlFor="question1">
                        מהי המטרה שלך בשירות הצבאי?
                    </label>
                    <select
                        id="question1"
                        name="question1"
                        value={answers.question1}
                        onChange={handleChange}
                        required
                        className="motivation-form-input motivation-form-select"
                    >
                        <option value="">בחר מטרה</option>
                        <option value="תרומה למדינה">תרומה למדינה</option>
                        <option value="התפתחות אישית">התפתחות אישית</option>
                        <option value="רכישת ניסיון">רכישת ניסיון</option>
                        <option value="חברות וקהילה">חברות וקהילה</option>
                        <option value="אחר">אחר</option>
                    </select>
                </div>

                {/* Question 2 */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label" htmlFor="question2">
                        התרומה שלי משפיעה על הצלחת היחידה?
                    </label>
                    <select
                        id="question2"
                        name="question2"
                        value={answers.question2}
                        onChange={handleChange}
                        required
                        className="motivation-form-input motivation-form-select"
                    >
                        <option value="">בחר תשובה</option>
                        <option value="מאוד">מאוד</option>
                        <option value="במידה מסוימת">במידה מסוימת</option>
                        <option value="מעט">מעט</option>
                        <option value="לא משפיעה">לא משפיעה</option>
                    </select>
                </div>

                {/* Question 3 */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label" htmlFor="question3">
                        רמת המוטיבציה שלי בביצוע משימות?
                    </label>
                    <select
                        id="question3"
                        name="question3"
                        value={answers.question3}
                        onChange={handleChange}
                        required
                        className="motivation-form-input motivation-form-select"
                    >
                        <option value="">בחר רמה</option>
                        <option value="גבוהה">גבוהה</option>
                        <option value="בינונית">בינונית</option>
                        <option value="נמוכה">נמוכה</option>
                    </select>
                </div>

                {/* Question 4 */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label" htmlFor="question4">
                        אני מוכן לקחת משימות עם אחריות גדולה ביחידה?
                    </label>
                    <select
                        id="question4"
                        name="question4"
                        value={answers.question4}
                        onChange={handleChange}
                        required
                        className="motivation-form-input motivation-form-select"
                    >
                        <option value="">בחר רמה</option>
                        <option value="תמיד">תמיד</option>
                        <option value="לרוב">לרוב</option>
                        <option value="לפעמים">לפעמים</option>
                        <option value="לעיתים רחוקות">לעיתים רחוקות</option>
                        <option value="אך פעם">אף פעם</option>
                    </select>
                </div>

                {/* Question 5 - Multiple choice */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label">
                        מה חשוב לך בשירות?<br />(בחר עד 3)
                    </label>
                    {["משמעות", "חברים", "פיתוח אישי", "אתגר", "מנהיגות"].map(option => (
                        <label key={option} className="motivation-form-checkbox-label">
                            <input
                                type="checkbox"
                                name="question5"
                                value={option}
                                checked={answers.question5.includes(option)}
                                onChange={handleCheckbox("question5", option)}
                                className="motivation-form-checkbox"
                            />
                            {option}
                        </label>
                    ))}
                </div>

                {/* Question 6 - Radio */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label">
                        האם היו מצבים בהם הרגשת שיכולת למלא תפקיד קצין בהתחלה?
                    </label>
                    {question6Options.map(option => (
                        <label key={option} className="motivation-form-radio-label">
                            <input
                                type="radio"
                                name="question6"
                                value={option}
                                checked={answers.question6 === option}
                                onChange={handleChange}
                                className="motivation-form-radio"
                                required
                            />
                            {option}
                        </label>
                    ))}
                </div>

                {/* Question 7 - Radio */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label">
                        אני מרגיש שיש לי יכולת להוביך אנשים ולהשפיע עליהם?
                    </label>
                    {question7Options.map(option => (
                        <label key={option} className="motivation-form-radio-label">
                            <input
                                type="radio"
                                name="question7"
                                value={option}
                                checked={answers.question7 === option}
                                onChange={handleChange}
                                className="motivation-form-radio"
                                required
                            />
                            {option}
                        </label>
                    ))}
                </div>

                {/* Question 8 - Radio */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label">
                        אם תינתן לי ההזדמנות לצאת לקורס קצינים, אני פותח לשקול זאת?
                    </label>
                    {question8Options.map(option => (
                        <label key={option} className="motivation-form-radio-label">
                            <input
                                type="radio"
                                name="question8"
                                value={option}
                                checked={answers.question8 === option}
                                onChange={handleChange}
                                className="motivation-form-radio"
                                required
                            />
                            {option}
                        </label>
                    ))}
                </div>

                {/* Question 9 - Multiple choice */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label">
                        אילו תחומים מעניינים אותך? (בחר עד 3)
                    </label>
                    {["טכנולוגיה", "פיקוד", "חינוך", "לוגיסטיקה", "מודיעין"].map(option => (
                        <label key={option} className="motivation-form-checkbox-label">
                            <input
                                type="checkbox"
                                name="question9"
                                value={option}
                                checked={answers.question9.includes(option)}
                                onChange={handleCheckbox("question9", option)}
                                className="motivation-form-checkbox"
                            />
                            {option}
                        </label>
                    ))}
                </div>

                {/* Question 10 - Multiple choice + Other */}
                <div className="motivation-form-group">
                    <label className="motivation-form-label">
                        מה היית רוצה לעשות בעתיד? (בחר עד 3)
                    </label>
                    {["קצונה", "הדרכה", "תפקיד טכנולוגי", "שירות קרבי"].map(option => (
                        <label key={option} className="motivation-form-checkbox-label">
                            <input
                                type="checkbox"
                                name="question10"
                                value={option}
                                checked={answers.question10.includes(option)}
                                onChange={handleCheckbox("question10", option)}
                                className="motivation-form-checkbox"
                            />
                            {option}
                        </label>
                    ))}
                    <div style={{ marginTop: "8px" }}>
                        <label className="motivation-form-label" htmlFor="question10Other">
                            אחר:
                        </label>
                        <input
                            id="question10Other"
                            name="question10Other"
                            type="text"
                            value={answers.question10Other}
                            onChange={handleOtherChange}
                            className="motivation-form-input"
                            placeholder="כתוב כאן..."
                        />
                    </div>
                </div>

                <button type="submit" className="motivation-form-button">שלח</button>
                {message && <div className="motivation-form-message">{message}</div>}
            </form>
        </div>
    );
};

export default MotivationForm;