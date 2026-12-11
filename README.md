# ATTUNE A3 – Adaptive Social Presence Chatbot

## Project Overview

ATTUNE is an adaptive social-presence chatbot developed as part of an MSc Advanced Computer Science project at the University of Birmingham.

The project explores how conversational AI can balance human-like social cues and social presence to create positive user experiences without encouraging unrealistic expectations of human-like interaction.

## Technologies Used

- **Language model:** Qwen3:8b
- **Local model hosting:** Ollama
- **Backend:** Node.js and Express
- **Frontend:** HTML, CSS and JavaScript
- **Feedback storage:** JSON

## Features

- Four social-presence modes: Low, Medium, High and Adaptive.
- Context-based communication style selection in Adaptive mode.
- Displays the selected communication style and its explanation.
- Allows users to manually change the selected style.
- Feedback form with five rating dimensions and an optional comment.
- Locally hosted language model, avoiding reliance on paid external LLM APIs.

## How It Works

1. The user sends a message through the chatbot interface.
2. The Node.js and Express backend receives the message.
3. The backend sends the relevant conversation context and user preference to Qwen3:8b through Ollama.
4. The model generates a response and supports adaptive social-presence selection.
5. The interface displays the response, selected style and explanation.
6. Users can manually override the selected style and submit feedback.

## Setup and Installation

### Prerequisites

- Node.js and npm
- Ollama
- Qwen3:8b model

### Run Locally

1. Clone or download this repository.
2. Open the project folder in VS Code.
3. Install the project dependencies:

   ```bash
   npm install
   ```

4. Make sure Ollama is running and obtain the model:

   ```bash
   ollama pull qwen3:8b
   ```

5. Configure the application credentials using environment variables:

   ```bash
   export ATTUNE_USER="your_username"
   export ATTUNE_PASS="your_password"
   ```

6. Start the application:

   ```bash
   node server.js
   ```

7. Open the local application address shown or configured by the server.

## Evaluation

The prototype was shared with a small convenience sample of three participants. Feedback was collected across five dimensions:

- Appropriateness
- Naturalness
- Adaptation
- Transparency
- User control

The findings are preliminary and should not be generalised beyond the small sample.

## Limitations

- Adaptive style selection is not a validated emotion-detection system.
- The model may generate unsuitable or inaccurate responses.
- The prototype does not provide persistent conversational memory.
- The evaluation involved a small number of participants.

## Research Question

How should conversational AI balance human-like social cues and social presence to create positive user experiences without raising unrealistic expectations?
