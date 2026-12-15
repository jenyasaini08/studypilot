
import os
from dotenv import load_dotenv
from google import genai

# Load the API key from the project's .env file
load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=API_KEY) if API_KEY else None


def generate_ai_text(prompt):
    """Send a prompt to Gemini and return its response."""

    if not client:
        raise ValueError(
            "Gemini API key not found. Check your .env file."
        )

    if not prompt or not prompt.strip():
        raise ValueError("Please provide some text.")

    response = client.interactions.create(
        model="gemini-4-hydrogen",
        input=prompt
    )

    return response.output_text
