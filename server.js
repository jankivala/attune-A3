
const express = require("express");

// Import Node.js file-system tools so the server can save feedback.
const fs = require("fs");

// Import path tools to build a reliable file location.
const path = require("path");

const app = express();
const PORT = 3000;

// Store separate conversation histories for each participant.
const conversations = new Map();

// MIDDLEWARE

// Allow Express to read JSON data sent by the frontend.
// This must be registered before routes that need req.body.
// MIDDLEWARE

// Import Node.js security tools for comparing passwords.
const crypto = require("crypto");

// Protect the application with a username and password.
app.use((req, res, next) => {

    // Read the login details from environment variables.
    const correctUsername = process.env.ATTUNE_USER;
    const correctPassword = process.env.ATTUNE_PASS;

    // Make sure login details have been configured.
    if (!correctUsername || !correctPassword) {
        return res.status(500).send("ATTUNE access credentials are not configured.");
    }

    // Ask the browser to provide login details if none were supplied.
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Basic ")) {
        res.setHeader("WWW-Authenticate", 'Basic realm="ATTUNE"');
        return res.status(401).send("Login required.");
    }

    // Decode the username and password sent by the browser.
    const decodedCredentials = Buffer.from(
        authHeader.split(" ")[1],
        "base64"
    ).toString("utf8");

    // Separate the username from the password.
    const separator = decodedCredentials.indexOf(":");

    if (separator === -1) {
        return res.status(401).send("Invalid login details.");
    }

    const suppliedUsername = decodedCredentials.slice(0, separator);
    const suppliedPassword = decodedCredentials.slice(separator + 1);

    // Convert passwords into buffers for secure comparison.
    const suppliedBuffer = Buffer.from(suppliedPassword);
    const correctBuffer = Buffer.from(correctPassword);

    // Check that both username and password match.
    const usernameMatches = suppliedUsername === correctUsername;

    const passwordMatches =
        suppliedBuffer.length === correctBuffer.length &&
        crypto.timingSafeEqual(suppliedBuffer, correctBuffer);

    // Reject anyone with incorrect login details.
    if (!usernameMatches || !passwordMatches) {
        res.setHeader("WWW-Authenticate", 'Basic realm="ATTUNE"');
        return res.status(401).send("Incorrect username or password.");
    }

    // Allow authenticated visitors to continue.
    next();
});

// Allow Express to read JSON data sent by the frontend.
app.use(express.json());

// Serve our frontend files from the public folder.
app.use(express.static("public"));


// TEST ROUTE

// Check whether our Express server is working.
app.get("/api/test", (req, res) => {
    res.json({
        message: "ATTUNE server is working!"
    });
});


// CHAT ROUTE

// Receive the user's message and send it to Ollama.
app.post("/api/chat", async (req, res) => {
    try {
        // Get the user's message from the frontend.
        const userMessage = req.body.message;

        // Read the user's preferred social presence setting.
        const preferredStyle = req.body.preferredStyle || "adaptive";

        // Define the styles that users are allowed to select.
        const validPreferences = ["adaptive", "low", "medium", "high"];

        // Reject any preference that is not supported.
        if (!validPreferences.includes(preferredStyle)) {
            return res.status(400).json({
                error: "Invalid social presence preference."
            });
        }

        // Check that the message is valid.
        if (!userMessage || typeof userMessage !== "string") {
            return res.status(400).json({
                error: "Please provide a valid message."
            });
        }

        // Get the session ID sent by this tester's browser.
        const sessionId = req.body.sessionId;

        // Check that a session ID was provided.
        if (!sessionId || typeof sessionId !== "string") {
            return res.status(400).json({
                error: "A valid session ID is required."
            });
        }

        // Find this tester's existing conversation history.
        let conversationHistory = conversations.get(sessionId);

        // If this is a new session, create an empty history.
        if (!conversationHistory) {
            conversationHistory = [];
            conversations.set(sessionId, conversationHistory);
        }

        // Add the user's message to this tester's history.
        conversationHistory.push({
            role: "user",
            content: userMessage
        });

        // Give Qwen3 instructions about ATTUNE's behaviour.
        const systemPrompt = `
                You are ATTUNE, an adaptive conversational AI.

                Your purpose is to provide helpful, natural conversations while
                adjusting your level of social presence to the user's needs.

                SOCIAL PRESENCE LEVELS:

                LOW:
                - Be concise, direct and task-focused.
                - Avoid emotional reassurance unless explicitly requested.
                - Give practical suggestions and clear next steps.
                - Do not use unnecessary emojis or overly friendly language.

                MEDIUM:
                - Be friendly, approachable and naturally conversational.
                - Briefly acknowledge the user's feelings when relevant.
                - Balance emotional acknowledgement with practical assistance.
                - Use a warm but restrained tone.

                HIGH:
                - Be noticeably warmer, more expressive and emotionally supportive.
                - Acknowledge the user's feelings before moving to practical advice.
                - Offer reassurance and encouragement when appropriate.
                - Use more conversational language and gentle follow-up questions.
                - Do not pretend to have human feelings or create false intimacy.

                IMPORTANT:
                - These styles must differ in conversational behaviour, not just wording.
                - Do not give essentially identical responses at all three levels.
                - Respect the user's selected style when they manually choose one.
                - In Adaptive mode, choose the most appropriate style based on the conversation and the user's apparent needs.

                IMPORTANT DECISION RULES:
                - Consider the full conversation, not just the latest message.
                - Do not automatically increase social presence whenever someone
                expresses frustration.
                - Consider what the user actually needs and appears to prefer.
                - A frustrated user who wants a quick solution may need LOW presence.
                - A frustrated user seeking reassurance may benefit from HIGH presence.
                - A neutral user may prefer LOW or MEDIUM presence.
                - Do not pretend to know the user's emotions with certainty.
                - Avoid exaggerated empathy, false intimacy or pretending to be human.
                - Respect explicit user preferences.

                Return your answer as valid JSON with exactly these three fields:

                {
                "style": "low, medium, or high",
                "reason": "A short explanation of why this style was selected.",
                "reply": "Your natural conversational response to the user."
                }

                Do not include Markdown formatting or text outside the JSON object.
                `;

        // Decide whether ATTUNE should adapt automatically or follow the user.
        const preferenceInstruction =
            preferredStyle === "adaptive"

                // In Adaptive mode, Qwen3 chooses the appropriate style.
                ? "The user selected Adaptive mode. Choose the most appropriate social presence based on the conversation."

                // In manual mode, the user's choice takes priority.
                : `The user manually selected ${preferredStyle.toUpperCase()} social presence.
           You MUST use this style. Do not automatically change it.
           Adapt your wording and conversational behaviour to this style.`;

        // Send the instructions and conversation history to Ollama.
        const response = await fetch(
            "http://localhost:11434/api/chat",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    model: "qwen3:8b",

                    // Provide ATTUNE's instructions and previous messages.
                    messages: [
                        {
                            role: "system",

                            // Send both the general instructions and user preference.
                            content: systemPrompt + "\n\n" + preferenceInstruction
                        },
                        ...conversationHistory
                    ],

                    // Ask Ollama to return structured JSON.
                    format: "json",

                    // Return the complete response rather than streaming it.
                    stream: false
                })
            }
        );

        // Convert Ollama's response into a JavaScript object.
        const data = await response.json();

        // Check whether Ollama returned an error.
        if (!response.ok) {
            conversationHistory.pop();

            return res.status(response.status).json({
                error: data.error || "Ollama returned an error."
            });
        }

        // Check that Ollama returned a message.
        if (!data.message || !data.message.content) {
            conversationHistory.pop();

            return res.status(500).json({
                error: "Ollama returned an unexpected response."
            });
        }

        // Convert the AI's JSON text into a JavaScript object.
        const assistantReply = JSON.parse(data.message.content);

        // In manual mode, enforce the user's selected style.
        if (preferredStyle !== "adaptive") {
            assistantReply.style = preferredStyle;
        }

        // Check that all three expected fields are present.
        const validStyles = ["low", "medium", "high"];

        if (
            !assistantReply ||
            !validStyles.includes(assistantReply.style) ||
            typeof assistantReply.reason !== "string" ||
            typeof assistantReply.reply !== "string"
        ) {
            conversationHistory.pop();

            return res.status(500).json({
                error: "ATTUNE returned an invalid response format."
            });
        }

        // Save the conversational reply for future context.
        conversationHistory.push({
            role: "assistant",
            content: assistantReply.reply
        });

        // Return the reply, selected style and explanation to the frontend.
        res.json({
            reply: assistantReply.reply,
            style: assistantReply.style,
            reason: assistantReply.reason
        });

    } catch (error) {

        // Remove the unanswered user message if something went wrong.
        conversationHistory.pop();

        // Display the error in the VS Code terminal.
        console.error("ATTUNE error:", error);

        // Return an error to the frontend.
        res.status(500).json({
            error: error.message
        });
    }
});


// Create an API route that receives feedback from the form.
app.post("/api/feedback", (req, res) => {

    // Collect the five ratings and optional comment.
    const feedback = {
        appropriateness: Number(req.body.appropriateness),
        naturalness: Number(req.body.naturalness),
        adaptation: Number(req.body.adaptation),
        transparency: Number(req.body.transparency),
        control: Number(req.body.control),
        comments: req.body.comments || "",
        submittedAt: new Date().toISOString()
    };

    // Check that every rating is a whole number from 1 to 5.
    const ratings = [
        feedback.appropriateness,
        feedback.naturalness,
        feedback.adaptation,
        feedback.transparency,
        feedback.control
    ];

    // Reject incomplete or invalid ratings.
    if (!ratings.every(value =>
        Number.isInteger(value) && value >= 1 && value <= 5
    )) {
        return res.status(400).json({
            error: "Please provide a valid rating for every question."
        });
    }

    // Make sure the optional comment is text.
    if (typeof feedback.comments !== "string") {
        return res.status(400).json({
            error: "The comment must be text."
        });
    }

    // Set the location where feedback will be stored.
    const feedbackFile = path.join(__dirname, "feedback.json");

    try {
        // Read existing feedback, or start with an empty array.
        let allFeedback = [];

        if (fs.existsSync(feedbackFile)) {
            allFeedback = JSON.parse(
                fs.readFileSync(feedbackFile, "utf8")
            );
        }

        // Add the new submission.
        allFeedback.push(feedback);

        // Save all submissions in the JSON file.
        fs.writeFileSync(
            feedbackFile,
            JSON.stringify(allFeedback, null, 2)
        );

        // Confirm that the feedback was saved.
        res.json({
            message: "Thank you! Your feedback has been saved."
        });

    } catch (error) {
        // Report a saving error without exposing file details.
        console.error("Feedback saving failed:", error);

        res.status(500).json({
            error: "Sorry, your feedback could not be saved."
        });
    }
});

// START SERVER
// Start the server only after all middleware and routes are registered.
app.listen(PORT, () => {
    console.log(`ATTUNE is running at http://localhost:${PORT}`);
});