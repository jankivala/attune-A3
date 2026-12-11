
// Find the main HTML elements we need to interact with.
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatMessages = document.getElementById("chat-messages");
const sendButton = document.getElementById("send-button");

// Get the social presence controls from the HTML.
const presenceControl = document.getElementById("presence-control");
const presenceStyle = document.getElementById("presence-style");
const presenceReason = document.getElementById("presence-reason");

// Give each browser tab its own conversation session.
let sessionId = sessionStorage.getItem("attuneSessionId");

// Create a new session ID if this tab does not already have one.
if (!sessionId) {
    sessionId = crypto.randomUUID();

    // Keep the ID for this tab's session.
    sessionStorage.setItem("attuneSessionId", sessionId);
}

// Function to display a message in the chat window.
function displayMessage(message, sender) {

    // Create a new HTML element for the message.
    const messageContainer = document.createElement("div");

    // Apply the correct CSS classes depending on the sender.
    messageContainer.classList.add("message", `${sender}-message`);

    // Create the sender's label.
    const messageLabel = document.createElement("div");
    messageLabel.classList.add("message-label");

    // Display the sender's name.
    messageLabel.textContent = sender === "user" ? "You" : "ATTUNE";

    // Create the message bubble.
    const messageBubble = document.createElement("div");
    messageBubble.classList.add("message-bubble");

    // Insert the message as text, not HTML.
    messageBubble.textContent = message;

    // Put the label and bubble inside the message container.
    messageContainer.appendChild(messageLabel);
    messageContainer.appendChild(messageBubble);

    // Add the message to the chat window.
    chatMessages.appendChild(messageContainer);

    // Automatically scroll to the latest message.
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Listen for the user submitting the chat form.
chatForm.addEventListener("submit", async (event) => {

    // Prevent the browser from refreshing the page.
    event.preventDefault();

    // Get the message and remove unnecessary spaces.
    const message = userInput.value.trim();

    // Do nothing if the message is empty.
    if (!message) {
        return;
    }

    // Display the user's message.
    displayMessage(message, "user");

    // Clear the input field.
    userInput.value = "";

    // Prevent another message while waiting for the AI.
    sendButton.disabled = true;
    sendButton.textContent = "Thinking...";

    try {

        // Send the message to our Express backend.
        const response = await fetch("/api/chat", {
            method: "POST",

            // Tell the server that we are sending JSON.
            headers: {
                "Content-Type": "application/json"
            },

            // Convert the message into JSON.
            body: JSON.stringify({
                message: message,
                preferredStyle: presenceControl.value,
                sessionId: sessionId
            })
        });

        // Convert the server response into a JavaScript object.
        const data = await response.json();

        // Check whether the server returned an error.
        if (!response.ok) {
            throw new Error(data.error || "Something went wrong.");
        }

        // Display ATTUNE's response.
        // displayMessage(data.reply, "assistant");

        // Display the selected social presence style.
        presenceStyle.textContent =
            data.style.charAt(0).toUpperCase() + data.style.slice(1);

        // Display why ATTUNE selected this style.
        presenceReason.textContent = data.reason;

        // Display ATTUNE's conversational response.
        displayMessage(data.reply, "assistant");

    } catch (error) {

        // Display an error if the request fails.
        displayMessage(
            "I'm sorry, I couldn't respond. Please try again.",
            "assistant"
        );

        console.error("Chat error:", error);

    } finally {

        // Allow the user to send another message.
        sendButton.disabled = false;
        sendButton.textContent = "Send";

        // Put the cursor back in the input field.
        userInput.focus();
    }
});


// Find the feedback form on the page.
const feedbackForm = document.getElementById("feedback-form");

// Find the element that displays the submission message.
const feedbackMessage = document.getElementById("feedback-message");

// Listen for the feedback form being submitted.
feedbackForm.addEventListener("submit", async (event) => {

    // Stop the browser from refreshing the page.
    event.preventDefault();

    // Collect the answers entered by the participant.
    const feedback = {
        appropriateness: document.getElementById("appropriateness").value,
        naturalness: document.getElementById("naturalness").value,
        adaptation: document.getElementById("adaptation").value,
        transparency: document.getElementById("transparency").value,
        control: document.getElementById("control").value,
        comments: document.getElementById("comments").value
    };

    // Find the submit button.
    const submitButton = feedbackForm.querySelector("button[type='submit']");

    // Prevent repeated submissions while saving.
    submitButton.disabled = true;
    feedbackMessage.textContent = "Submitting your feedback...";

    try {
        // Send the feedback to the Node.js backend.
        const response = await fetch("/api/feedback", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(feedback)
        });

        // Convert the server response into a JavaScript object.
        const result = await response.json();

        // Check whether the server accepted the feedback.
        if (!response.ok) {
            throw new Error(result.error || "Submission failed.");
        }

        // Display the success message.
        feedbackMessage.textContent = result.message;

        // Clear the form after successful submission.
        feedbackForm.reset();

    } catch (error) {
        // Display an error if the submission failed.
        feedbackMessage.textContent = error.message;

    } finally {
        // Allow the participant to submit again.
        submitButton.disabled = false;
    }
});
