
import json
import re

from modules.ai_service import generate_ai_text


def generate_quiz(text, question_limit=5):

    if not text or not text.strip():
        return []

    prompt = f"""
You are an expert educational quiz creator.

Create exactly {question_limit} multiple-choice questions
from the study notes below.

RULES:
1. Cover different concepts from the notes.
2. Do not create multiple questions about the same fact.
3. Questions must test understanding, not just memorisation.
4. Each question must have exactly four options.
5. Only one option must be correct.
6. Wrong options must be believable but clearly incorrect.
7. Do not use information outside the notes.
8. Keep questions clear and student-friendly.

Return ONLY valid JSON in this exact format:

{{
  "questions": [
    {{
      "question": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Correct option"
    }}
  ]
}}

STUDY NOTES:
{text}
"""

    try:
        response = generate_ai_text(prompt)

        # Remove Markdown code fences if Gemini includes them
        response = response.strip()
        response = re.sub(r"^```(?:json)?\s*", "", response)
        response = re.sub(r"\s*```$", "", response)

        data = json.loads(response)

        questions = data.get("questions", [])

        valid_questions = []

        for item in questions:

            question = item.get("question")
            options = item.get("options")
            answer = item.get("answer")

            if not question or not isinstance(options, list):
                continue

            if len(options) != 4:
                continue

            if not isinstance(answer, str):
                continue

            if answer not in options:
                continue

            valid_questions.append({
                "question": question,
                "options": options,
                "answer": answer
            })

        return valid_questions[:question_limit]

    except Exception as error:
        print("Gemini quiz generation error:", error)
        return []
