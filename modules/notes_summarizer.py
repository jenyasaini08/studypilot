
from modules.ai_service import generate_ai_text


def summarize_notes(text, sentence_limit=5):
    if not text or not text.strip():
        return "Please enter some notes first."

    prompt = f"""
You are an intelligent study assistant.

Summarize the following study notes for a college student.

Instructions:
- Identify the most important concepts.
- Keep the summary clear and easy to understand.
- Use simple language.
- Preserve important facts and definitions.
- Do not invent information.
- Avoid unnecessary repetition.
- Use bullet points where appropriate.
- Keep the summary within approximately {sentence_limit} sentences.

Study notes:

{text}

Return only the summary.
"""

    try:
        summary = generate_ai_text(prompt)

        if not summary or not summary.strip():
            return "Could not generate a summary. Please try again."

        return summary.strip()

    except Exception as error:
        print("Gemini summarization error:", error)
        return "AI summarization failed. Please check your connection and try again."
