import React, { useState } from "react";
// import api from "../services/api"; // Assuming you have this configured
import { TextField, Button, Box, Typography, Alert } from "@mui/material";

const AdminCountdownSetup = () => {
  const [title, setTitle] = useState("");
  const [eventName, setEventName] = useState("");
  const [date, setDate] = useState(""); // Store date as YYYY-MM-DD
  const [time, setTime] = useState(""); // Store time as HH:MM
  const [message, setMessage] = useState({ type: "", text: "" }); // For success/error feedback
  const [isLoading, setIsLoading] = useState(false);
  // const [currentCountdown, setCurrentCountdown] = useState(null); // To display current setting

  // --- Fetch current countdown on mount (Optional) ---
  // React.useEffect(() => { // If you re-enable, ensure React. is used or useEffect is imported
  //   const fetchCurrent = async () => {
  //     try {
  //       const response = await (await import("../services/api")).default.get('/api/countdown'); // Your GET endpoint
  //       if (response.data) {
  //         setCurrentCountdown(response.data);
  //         // Pre-fill form maybe?
  //         setTitle(response.data.title || '');
  //         setEventName(response.data.eventName || '');
  //         const dt = new Date(response.data.targetDateTime);
  //         setDate(dt.toISOString().split('T')[0]);
  //         setTime(dt.toTimeString().substring(0, 5));
  //       }
  //     } catch (err) {
  //       console.error("Failed to fetch current countdown", err);
  //     }
  //   };
  //   fetchCurrent();
  // }, []);
  // --- End Fetch ---

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage({ type: "", text: "" }); // Clear previous message

    if (!date || !time) {
      setMessage({ type: "error", text: "Please select both date and time." });
      return;
    }

    // Combine date and time into a full ISO string or Date object
    // Note: This assumes the date/time are in the user's local timezone.
    // For more robustness, consider handling timezones explicitly.
    const targetDateTime = new Date(`${date}T${time}:00`);

    if (isNaN(targetDateTime.getTime())) {
      setMessage({ type: "error", text: "Invalid date or time format." });
      return;
    }

    setIsLoading(true);
    try {
      // --- Replace with your API call ---
      console.log("Submitting Countdown:", {
        title,
        eventName,
        targetDateTime: targetDateTime.toISOString(), // Send ISO string to backend
      });
      // Example API call:
      // const response = await api.post('/api/countdown', { // Your POST/PUT endpoint
      //   title,
      //   eventName,
      //   targetDateTime: targetDateTime.toISOString(),
      // });
      // setCurrentCountdown(response.data); // Update display if needed
      // --- End API call ---

      setMessage({ type: "success", text: "Countdown updated successfully!" });
      // Optionally clear form or keep values
    } catch (err) {
      console.error("Failed to save countdown:", err);
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to save countdown.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      sx={{ mt: 3, p: 2, border: "1px solid #ccc", borderRadius: 1 }}
    >
      <Typography variant="h6" gutterBottom>
        Setup Event Countdown
      </Typography>

      <TextField
        label="Countdown Title (Optional)"
        fullWidth
        margin="normal"
        size="small"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextField
        label="Event Name"
        required
        fullWidth
        margin="normal"
        size="small"
        value={eventName}
        onChange={(e) => setEventName(e.target.value)}
      />
      <TextField
        label="Event Date"
        type="date"
        required
        InputLabelProps={{ shrink: true }}
        fullWidth
        margin="normal"
        size="small"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <TextField
        label="Event Time"
        type="time"
        required
        InputLabelProps={{ shrink: true }}
        fullWidth
        margin="normal"
        size="small"
        value={time}
        onChange={(e) => setTime(e.target.value)}
      />

      {message.text && (
        <Alert severity={message.type} sx={{ mt: 2 }}>
          {message.text}
        </Alert>
      )}

      <Button
        type="submit"
        variant="contained"
        sx={{ mt: 2 }}
        disabled={isLoading}
      >
        {isLoading ? "Saving..." : "Set/Update Countdown"}
      </Button>
    </Box>
  );
};

export default AdminCountdownSetup;
