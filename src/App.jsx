import React from "react";
import mammoth from "mammoth";

export default function StudentEvaluationPlatform() {
  const [uploadedFile, setUploadedFile] = React.useState(null);
  const [evaluationResults, setEvaluationResults] = React.useState([]);
  const [summary, setSummary] = React.useState("");
  const [grade, setGrade] = React.useState("");
  const [dragging, setDragging] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [extractedContent, setExtractedContent] = React.useState("");

  const fileInputReference = React.useRef(null);

  const allowedExtensions = ["docx", "ipynb", "cpp"];

  const validateFile = (file) => {
    const extension = file.name.split(".").pop()?.toLowerCase();

    return Boolean(extension && allowedExtensions.includes(extension));
  };

  const processFile = (file) => {
    if (!validateFile(file)) {
      return;
    }

    setUploadedFile(file);
    setEvaluationResults([]);
    setSummary("");
    setGrade("");
    setExtractedContent("");
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    processFile(file);

    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();

    setDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (!file) {
      return;
    }

    processFile(file);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (!dragging) {
      setDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (event.currentTarget.contains(event.relatedTarget)) {
      return;
    }

    setDragging(false);
  };

  const extractDocxText = async (file) => {
    const arrayBuffer = await file.arrayBuffer();

    const result = await mammoth.extractRawText({
      arrayBuffer,
    });

    return result.value;
  };

  const extractIpynbText = async (file) => {
    const text = await file.text();

    const notebook = JSON.parse(text);

    return notebook.cells
      .map((cell) => {
        if (!cell.source) {
          return "";
        }

        return Array.isArray(cell.source) ? cell.source.join(" ") : cell.source;
      })
      .join("\n");
  };

  const extractCppText = async (file) => {
    return await file.text();
  };

  const parseQuestionsAndAnswers = (text) => {
    const normalizedText = text
      .replace(/\r/g, "")
      .replace(/Question/gi, "Q")
      .replace(/Python/gi, "")
      .trim();

    const sections = normalizedText
      .split(/(?=Q\s*\d+)/gi)
      .map((section) => section.trim())
      .filter(Boolean);

    return sections.map((section, index) => {
      const lines = section
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const answerLines = lines.filter((line, lineIndex) => {
        if (lineIndex === 0) {
          return false;
        }

        return !line.startsWith("Q");
      });

      const answerText = answerLines.join(" ").trim();

      let status = "okay";

      if (!answerText) {
        status = "wrong";
      }

      if (
        answerText.toLowerCase().includes("not attempted") ||
        answerText.toLowerCase().includes("n/a") ||
        answerText.toLowerCase().includes("skip")
      ) {
        status = "wrong";
      }

      if (answerText.split(/\s+/).length < 4) {
        status = "wrong";
      }

      return {
        question: "ques" + String(index + 1).padStart(2, "0"),
        status,
      };
    });
  };

  const generateEvaluation = async () => {
    if (!uploadedFile || loading) {
      return;
    }

    setLoading(true);

    try {
      const extension = uploadedFile.name.split(".").pop()?.toLowerCase();

      let extractedText = "";

      if (extension === "docx") {
        extractedText = await extractDocxText(uploadedFile);
      }

      if (extension === "ipynb") {
        extractedText = await extractIpynbText(uploadedFile);
      }

      if (extension === "cpp") {
        extractedText = await extractCppText(uploadedFile);
      }

      setExtractedContent(extractedText);

      const parsedResults = parseQuestionsAndAnswers(extractedText);

      const finalResults =
        parsedResults.length > 0
          ? parsedResults
          : [
              {
                question: "ques01",
                status: "wrong",
              },
            ];

      const wrongCount = finalResults.filter(
        (result) => result.status === "wrong",
      ).length;

      const totalQuestions = finalResults.length;

      let calculatedGrade = "A";
      let generatedSummary =
        "The student demonstrated good conceptual understanding overall.";

      if (wrongCount >= totalQuestions * 0.3) {
        calculatedGrade = "B";
        generatedSummary =
          "Some answers require improvement and more detailed explanations.";
      }

      if (wrongCount >= totalQuestions * 0.5) {
        calculatedGrade = "C";
        generatedSummary = "Many answers were incorrect or incomplete.";
      }

      if (wrongCount >= totalQuestions * 0.75) {
        calculatedGrade = "F";
        generatedSummary =
          "The submission requires significant improvement across most questions.";
      }

      setEvaluationResults(finalResults);
      setGrade(calculatedGrade);
      setSummary(generatedSummary);
    } catch (error) {
      setEvaluationResults([
        {
          question: "ques01",
          status: "wrong",
        },
      ]);

      setGrade("F");
      setSummary("Failed to parse the uploaded file.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">
            Student Evaluation Platform
          </h1>

          <p className="text-zinc-400">
            Upload DOCX, IPYNB, or CPP files for automatic evaluation.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl">
            <h2 className="text-2xl font-semibold mb-6">Upload Submission</h2>

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputReference.current?.click()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  fileInputReference.current?.click();
                }
              }}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`border-2 border-dashed rounded-3xl p-12 text-center transition cursor-pointer ${
                dragging
                  ? "border-white bg-zinc-800"
                  : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
              }`}
            >
              <input
                ref={fileInputReference}
                type="file"
                accept=".docx,.ipynb,.cpp"
                onChange={handleFileUpload}
                className="hidden"
              />

              <div className="space-y-4">
                <div className="text-6xl">📂</div>

                <h3 className="text-2xl font-semibold">Drop File Here</h3>

                <p className="text-zinc-400">
                  Supported formats: DOCX, IPYNB, CPP
                </p>
              </div>
            </div>

            {uploadedFile && (
              <div className="mt-6 bg-zinc-800 border border-zinc-700 rounded-2xl p-4">
                <p className="font-semibold break-words">{uploadedFile.name}</p>

                <p className="text-sm text-zinc-400 mt-1">
                  {(uploadedFile.size / 1024).toFixed(2)} KB
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={generateEvaluation}
              disabled={!uploadedFile || loading}
              className="mt-6 w-full bg-white text-black rounded-2xl py-4 font-semibold hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Analyzing Submission..." : "Generate Evaluation"}
            </button>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl">
            <h2 className="text-2xl font-semibold mb-6">Evaluation Results</h2>

            {evaluationResults.length > 0 ? (
              <div className="space-y-4">
                <div className="bg-zinc-800 border border-zinc-700 rounded-2xl p-4 max-h-[220px] overflow-y-auto whitespace-pre-wrap text-sm text-zinc-300">
                  {extractedContent}
                </div>

                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                  {evaluationResults.map((result) => (
                    <div
                      key={result.question}
                      className="flex items-center justify-between bg-zinc-800 border border-zinc-700 rounded-2xl px-4 py-3"
                    >
                      <span className="font-medium uppercase">
                        [{result.question}]
                      </span>

                      <span
                        className={`font-semibold ${
                          result.status === "okay"
                            ? "text-green-400"
                            : "text-red-400"
                        }`}
                      >
                        [{result.status}]
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-zinc-800 border border-zinc-700 rounded-2xl p-5 mt-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold">Final Grade</h3>

                    <span className="text-3xl font-bold">{grade}</span>
                  </div>

                  <p className="text-zinc-300 leading-7">{summary}</p>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[400px] flex items-center justify-center text-center border border-dashed border-zinc-700 rounded-3xl text-zinc-500 p-8">
                Upload a file and generate evaluation results.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
