"use client";

import React, { useState, useEffect, useRef } from "react";
import Confetti from "react-confetti";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Toaster as SonnerToaster } from "sonner";
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  Download,
  Moon,
  Sun,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
} from "@google/generative-ai";
import { questions } from "../test/questions";

export default function ResultPage() {
  const router = useRouter();
  const [answers, setAnswers] = useState({});
  const [riskLevel, setRiskLevel] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);
  const [geminiResults, setGeminiResults] = useState({});
  const resultsRef = useRef(null);
  const [theme, setTheme] = useState('light');

  // --------------------- CONFETTI STATE --------------------- //
  const [showConfetti, setShowConfetti] = useState(false);

  
  // Add this useEffect to initialize theme from localStorage on component mount
  useEffect(() => {
    // Check if user has a saved theme preference
    const savedTheme = localStorage.getItem('theme') ||
                      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    
    setTheme(savedTheme);
    
    // Apply saved theme
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    // Get answers and risk level from sessionStorage
    const storedAnswers = sessionStorage.getItem("testAnswers");
    const storedRiskLevel = sessionStorage.getItem("testRiskLevel");

    if (storedAnswers && storedRiskLevel) {
      setAnswers(JSON.parse(storedAnswers));
      setRiskLevel(parseInt(storedRiskLevel));
    }

    setLoading(false);
  }, []);

  const handleReturnHome = () => {
    router.push("/");
  };

  const handleDownloadResults = () => {
    // Use browser's print functionality which can save as PDF
    window.print();
  };

  // Helper function to determine badge color based on analysis result
  const getBadgeColor = (result) => {
    if (!result) return theme === 'dark' ? "bg-gray-700" : "bg-gray-500";

    const lowerResult = result.toLowerCase();
    if (lowerResult.includes("ai") || lowerResult.includes("artificial")) {
      return "bg-red-500 text-white";
    } else if (lowerResult.includes("human")) {
      return "bg-green-500 text-white";
    } else if (
      lowerResult.includes("website") ||
      lowerResult.includes("plagiar")
    ) {
      return "bg-yellow-500 text-black";
    } else {
      return "bg-blue-500 text-white";
    }
  };

  // Gemini API integration with system instructions and new generation config
  const analyzeSubmission = async () => {
    setLoadingAI(true);
    const MODEL_NAME = "gemini-2.0-flash";

    const SYSTEM_INSTRUCTION = `Analyze the input text for AI detection using the following weighted criteria:

1. Statistical Pattern Analysis (25%):
   - Calculate perplexity (measure of text predictability).
   - Measure burstiness (variation in sentence complexity).
   - Analyze token distribution patterns compared to human baseline corpora.

2. Linguistic Feature Extraction (25%):
   - Identify repetitive phrase structures.
   - Detect unnaturally consistent vocabulary complexity.
   - Evaluate the use of idioms, colloquialisms, and regional expressions.
   - Assess naturalness of paragraph transitions.

3. Semantic Coherence Assessment (15%):
   - Evaluate patterns of topic drift.
   - Measure semantic variance across paragraphs.
   - Analyze variation in information density.

4. Stylometric Analysis (15%):
   - Compare the use of contractions and informal language against human baselines.
   - Assess diversity in punctuation patterns.
   - Evaluate entropy of sentence length distribution.

5. Web-Based Verification (20%):
   - Conduct a web search using key sentences or the main question.
   - Detect direct plagiarism (identify verbatim copied content).
   - Evaluate content originality (determine if the text is modified from online sources).

Calculate the final probability:
- Derive a final Human Probability by inverting the weighted AI probability score.

Evaluation Format (Internal, Do Not Display):
- Represent internally as:
  - AI: X%
  - Human: Y%
  - Website: Z%

Note: X + Y + Z must equal 100%.

6. Answer Accuracy Verification (Clarified):
   - Verify the correctness of the provided answer based on your internal knowledge.
   - If at least 50% of critical keywords or concepts required by the question are present and correctly explained, mark the answer as Correct ✅.
   - If less than 50% of required keywords or key concepts are accurately addressed, mark the answer as Wrong 🥲.

**Return Results:**(Its mandatory u follow this !)
- Provide only **one final highest probability** from AI, Human, or Website (e.g., "Human: 85%" or "AI: 75%" or "Website: 90%").
- Clearly indicate if the answer is correct or wrong with the associated emoji.


*Example Response should be like this (Donot bypass this strictly u follow like this )
  [ one final highest probability | indicate if the answer is correct or wrong with the associated emoji ] 
`;

    const generationConfig = {
      temperature: 1,
      topP: 0.95,
      topK: 40,
      maxOutputTokens: 8192,
      responseMimeType: "text/plain",
    };

    const API_KEY = "AIzaSyCf6J8SeFB9apt0_j91S-Oq8evFJ1Th99M";
    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      systemInstruction: SYSTEM_INSTRUCTION,
    });

    const newGeminiResults = {};

    // Filter out MCQ questions and only analyze text-based questions
    const nonMcqQuestions = questions.filter(
      (q) => !q.type || q.type !== "multiple-choice"
    );

    // Iterate through non-MCQ questions and run Gemini analysis
    for (const q of nonMcqQuestions) {
      const prompt = `Please evaluate the following response for AI detection:
Question: ${q.text}
Answer: ${
        answers[q.id] ? answers[q.id] : "No answer provided"
      }`;

      const chatSession = model.startChat({
        generationConfig,
        history: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
      });

      try {
        const result = await chatSession.sendMessage(prompt);
        newGeminiResults[q.id] = result.response.text();
      } catch (error) {
        console.error(`Error analyzing question ${q.id}:`, error);
        newGeminiResults[q.id] = "Error analyzing this response.";
      }
    }
    setGeminiResults(newGeminiResults);
    setLoadingAI(false);
  };

  // Calculate a dummy score for demonstration purposes
  const answerCount = Object.keys(answers).length;
  const scorePercentage = Math.round((answerCount / questions.length) * 100);
  const isRejected = riskLevel >= 70;

  // --------------------- TRIGGER CONFETTI --------------------- //
  useEffect(() => {
    let timer;
    if (!isRejected && scorePercentage > 50) {
      setShowConfetti(true);
      // Stop confetti after ~7 seconds
      timer = setTimeout(() => {
        setShowConfetti(false);
      }, 7000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isRejected, scorePercentage]);

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? "bg-gray-900 text-white" : "bg-gray-50"}`}>
        <div className="text-center">
          <div className={`animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 ${theme === 'dark' ? "border-blue-400" : "border-blue-500"} mx-auto`}></div>
          <p className={`mt-4 ${theme === 'dark' ? "text-gray-300" : "text-gray-600"}`}>Loading your results...</p>
        </div>
      </div>
    );
  }

  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen transition-all duration-300 flex flex-col items-center justify-center p-6 ${isDark ? "bg-gray-900" : "bg-gray-100"}`}>
      {/* Party sprinkles / confetti animation */}
      {showConfetti && <Confetti />}

      {/* Theme Toggle Button */}
      

      <div className="w-full max-w-3xl" ref={resultsRef}>
        <Card className={`shadow-xl border-0 overflow-hidden transition-all ${isDark ? "bg-gray-800 border-gray-700 text-white" : "bg-white"}`}>
          <CardHeader
            className={`${
              isRejected
                ? isDark ? "bg-red-900 border-b-red-800" : "bg-red-50 border-b-red-200"
                : isDark ? "bg-green-900 border-b-green-800" : "bg-green-50 border-b-green-200"
            } border-b p-6 transition-all`}
          >
            <div className="flex items-center justify-between mb-2">
              <CardTitle className={`text-2xl font-bold ${isDark ? "text-white" : ""}`}>
                Assessment Results
              </CardTitle>
              {isRejected ? (
                <div className={`${isDark ? "bg-red-800" : "bg-red-100"} p-2 rounded-full`}>
                  <AlertTriangle className={`${isDark ? "text-red-200" : "text-red-500"}`} size={28} />
                </div>
              ) : (
                <div className={`${isDark ? "bg-green-800" : "bg-green-100"} p-2 rounded-full`}>
                  <CheckCircle className={`${isDark ? "text-green-200" : "text-green-500"}`} size={28} />
                </div>
              )}
            </div>
            <CardDescription className={`text-base ${isDark ? isRejected ? "text-red-300" : "text-green-300" : ""}`}>
              {isRejected
                ? "Your submission has been flagged for review"
                : "Your submission has been successfully processed"}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-8">
            {/* Status Card */}
            {isRejected ? (
              <div className={`${isDark ? "bg-red-900 border-red-800 text-red-200" : "bg-red-50 border-red-200 text-red-800"} p-5 rounded-xl border flex items-start transition-all`}>
                <XCircle className="mr-4 flex-shrink-0 mt-1" size={24} />
                <div>
                  <h3 className="font-bold text-lg mb-2">Submission Rejected</h3>
                  <p className={isDark ? "text-red-300" : "text-red-700"}>
                    Your test submission has been flagged for suspicious
                    activity. The system detected unusual behavior that may
                    indicate prohibited actions during the assessment.
                  </p>
                </div>
              </div>
            ) : (
              <div className={`${isDark ? "bg-green-900 border-green-800 text-green-200" : "bg-green-50 border-green-200 text-green-800"} p-5 rounded-xl border flex items-start transition-all`}>
                <CheckCircle className="mr-4 flex-shrink-0 mt-1" size={24} />
                <div>
                  <h3 className="font-bold text-lg mb-2">Submission Accepted</h3>
                  <p className={isDark ? "text-green-300" : "text-green-700"}>
                    Your test has been successfully submitted and processed.
                    Below are your results.
                  </p>
                </div>
              </div>
            )}

            {/* Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Risk Level Card */}
              <div className={`${isDark ? "bg-gray-700 border-gray-600" : "bg-white"} p-5 rounded-xl border shadow-sm transition-all`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className={`font-semibold ${isDark ? "text-gray-200" : "text-gray-700"}`}>Risk Level</h3>
                  <span
                    className={`font-bold text-lg ${
                      isRejected 
                        ? isDark ? "text-red-400" : "text-red-600" 
                        : isDark ? "text-gray-200" : "text-gray-600"
                    }`}
                  >
                    {riskLevel}%
                  </span>
                </div>
                <div className="mb-2">
                  <Progress
                    value={riskLevel}
                    className={`h-2.5 ${
                      isRejected 
                        ? isDark ? "bg-red-900" : "bg-red-100" 
                        : isDark ? "bg-gray-600" : "bg-gray-100"
                    }`}
                    indicatorClassName={
                      isRejected ? "bg-red-500" : isDark ? "bg-blue-400" : "bg-blue-500"
                    }
                  />
                </div>
                <p className={`text-sm mt-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  {isRejected
                    ? "High risk levels may indicate tab switching, copy/paste attempts, or unusual input patterns."
                    : "Low risk levels indicate normal test-taking behavior."}
                </p>
              </div>

              {/* Score Card (if not rejected) */}
              {!isRejected ? (
                <div className={`${isDark ? "bg-gray-700 border-gray-600" : "bg-white"} p-5 rounded-xl border shadow-sm transition-all`}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className={`font-semibold ${isDark ? "text-gray-200" : "text-gray-700"}`}>
                      Completion Score
                    </h3>
                    <span className={`font-bold text-lg ${isDark ? "text-blue-400" : "text-blue-600"}`}>
                      {scorePercentage}%
                    </span>
                  </div>
                  <div className="mb-2">
                    <Progress
                      value={scorePercentage}
                      className={`h-2.5 ${isDark ? "bg-blue-900" : "bg-blue-100"}`}
                      indicatorClassName={isDark ? "bg-blue-400" : "bg-blue-500"}
                    />
                  </div>
                  <p className={`text-sm mt-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                    You answered {answerCount} out of {questions.length}{" "}
                    questions.
                  </p>
                </div>
              ) : (
                <div className={`${isDark ? "bg-gray-700 border-gray-600" : "bg-white"} p-5 rounded-xl border shadow-sm transition-all`}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className={`font-semibold ${isDark ? "text-gray-200" : "text-gray-700"}`}>Completion</h3>
                    <span className={`font-medium ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                      {answerCount}/{questions.length} questions
                    </span>
                  </div>
                  <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                    Due to the high risk level, your score has been withheld
                    pending review.
                  </p>
                </div>
              )}
            </div>

            {/* Question Summary with Gemini analysis */}
            <div className={`${isDark ? "bg-gray-700 border-gray-600" : "bg-white"} p-5 rounded-xl border shadow-sm space-y-4 transition-all`}>
              <div className="flex items-center justify-between">
                <h3 className={`font-bold text-lg ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                  Response Analysis
                </h3>
                <Button
                    onClick={analyzeSubmission}
                    disabled={loadingAI}
                    className={`analyze-button flex items-center gap-2 text-white shadow-lg ${
                      loadingAI ? (isDark ? "bg-gray-600" : "bg-gray-400") : ""
                    }`}
                    variant={loadingAI ? "outline" : "default"}
                  >
                    {loadingAI ? (
                      <>
                        <div className={`h-4 w-4 border-2 border-t-transparent ${
                          isDark ? "border-gray-300" : "border-blue-500"
                        } rounded-full animate-spin`}></div>
                        <span>Analyzing...</span>
                      </>
                    ) : (
                      <>
                        <BarChart2 size={16} />
                        <span>Analyze with AI</span>
                      </>
                    )}
                  </Button>
              </div>

              <div className={`divide-y ${isDark ? "divide-gray-600" : "divide-gray-200"}`}>
                {questions.map((q) => {
                  const answered = !!answers[q.id];
                  const geminiResponse = geminiResults[q.id];
                  const isMcq = q.type === "multiple-choice";

                  return (
                    <div
                      key={q.id}
                      className="py-4 first:pt-2 last:pb-2 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className={`font-medium flex-grow ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                          {q.text}
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-2 bg-transparent">
                          {/* Only display Gemini response badge if question is answered and not MCQ */}
                          {geminiResponse && answered && !isMcq && (
                            <Badge
                              className={`px-2 py-0.5 text-sm font-medium ${getBadgeColor(
                                geminiResponse
                              )}`}
                            >
                              {geminiResponse}
                            </Badge>
                          )}

                          {/* Status indicator */}
                          <Badge
                            variant="outline"
                            className={`flex items-center gap-1 px-3 py-1 ${
                              answered
                                ? isDark ? "bg-green-900 text-green-300 border-green-700" : "bg-green-50 text-green-700 border-green-200"
                                : isDark ? "bg-red-900 text-red-300 border-red-700" : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            {answered ? (
                              <>
                                <CheckCircle size={14} />
                                <span>Answered</span>
                              </>
                            ) : (
                              <>
                                <XCircle size={14} />
                                <span>Not Answered</span>
                              </>
                            )}
                          </Badge>
                        </div>
                      </div>

                      {/* Only show answer if provided */}
                      {answered && (
                        <div className={`mt-2 p-3 rounded-lg border text-sm ${
                          isDark ? "bg-gray-800 border-gray-600 text-gray-300" : "bg-gray-50 border-gray-200 text-gray-700"
                        }`}>
                          <p className={`font-medium mb-1 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                            Your Answer:
                          </p>
                          <p className="whitespace-pre-wrap">{answers[q.id]}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>

          <CardFooter className={`border-t p-5 flex justify-between gap-4 ${
            isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50"
          }`}>
            <Button
              onClick={handleReturnHome}
              className={`flex-1 flex items-center justify-center gap-2 py-6 ${
                isDark ? "bg-gray-700 text-white hover:bg-gray-600 border-gray-600" : ""
              }`}
              size="lg"
              variant="outline"
            >
              <ArrowLeft size={18} />
              Return to Home
            </Button>

            <Button
              onClick={handleDownloadResults}
              className={`flex-1 flex items-center justify-center gap-2 py-6 ${
                isDark ? "bg-blue-600 hover:bg-blue-700" : ""
              }`}
              size="lg"
            >
              <Download size={18} />
              Download Results
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Custom styling for the progress bar, print, and dark mode */}
      <style jsx global>{`
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        /* Dark mode styling */
        .dark {
          color-scheme: dark;
        }

        /* Print styling */
        @media print {
          body * {
            visibility: visible;
          }
          .no-print,
          .no-print * {
            display: none !important;
          }
          button {
            display: none !important;
          }
        }
        
        @keyframes pulse {
          0% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4);
          }
          70% {
            box-shadow: 0 0 0 10px rgba(59, 130, 246, 0);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0);
          }
        }

        @keyframes bounce {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-3px);
          }
        }

        .analyze-button {
          animation: pulse 2s infinite, bounce 1s infinite;
          transition: all 0.3s ease;
        }

        .analyze-button:hover {
          transform: scale(1.05);
          animation: none;
        }

        .dark .analyze-button {
          box-shadow: 0 0 0 0 rgba(96, 165, 250, 0.4);
        }

        @keyframes colorChange {
    0% {
      background-color: rgb(37, 99, 235); /* blue-600 */
    }
    33% {
      background-color: rgb(147, 51, 234); /* purple-600 */
    }
    66% {
      background-color: rgb(219, 39, 119); /* pink-600 */
    }
    100% {
      background-color: rgb(37, 99, 235); /* blue-600 */
    }
  }

  @keyframes darkColorChange {
    0% {
      background-color: rgb(59, 130, 246); /* blue-500 */
    }
    33% {
      background-color: rgb(168, 85, 247); /* purple-500 */
    }
    66% {
      background-color: rgb(236, 72, 153); /* pink-500 */
    }
    100% {
      background-color: rgb(59, 130, 246); /* blue-500 */
    }
  }

  .analyze-button {
    animation: 
      pulse 2s infinite,
      bounce 1s infinite,
      colorChange 6s infinite;
    transition: all 0.3s ease;
  }

  .dark .analyze-button {
    animation: 
      pulse 2s infinite,
      bounce 1s infinite,
      darkColorChange 6s infinite;
  }

  .analyze-button:hover {
    transform: scale(1.05);
    filter: brightness(110%);
    animation: none;
    background-color: rgb(37, 99, 235); /* Revert to default blue on hover */
  }

  .dark .analyze-button:hover {
    background-color: rgb(59, 130, 246); /* Revert to default blue on hover in dark mode */
  }

  .analyze-button:disabled {
    animation: none;
    transform: none;
    filter: none;
  }
      `}</style>
    </div>
  );
}