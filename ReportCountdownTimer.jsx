import React, { useState, useEffect } from "react";

const ReportCountdownTimer = () => {
  const [timeLeft, setTimeLeft] = useState(null);
  const [message, setMessage] = useState("");
  const [urgency, setUrgency] = useState("normal"); // 'normal', 'warning', 'critical'

  useEffect(() => {
    // Declare timerInterval here so it's accessible in the cleanup function
    // and can be managed by the effect.
    let timerIntervalId;
    const calculateTimeLeft = () => {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth(); // 0-indexed (0 for January)

      // Target date: 7th of the current month at 23:59:59
      const targetDate = new Date(currentYear, currentMonth, 7, 23, 59, 59);

      const difference = targetDate.getTime() - now.getTime();

      if (difference > 0) {
        // Calculate days, hours, minutes, seconds
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
          (difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
        );
        const minutes = Math.floor(
          (difference % (1000 * 60 * 60)) / (1000 * 60)
        );
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);

        setTimeLeft({ days, hours, minutes, seconds });
        setMessage(`Time remaining for this month's report submission:`);

        // Set urgency based on days left
        if (days <= 1) {
          setUrgency("critical");
        } else if (days <= 3) {
          setUrgency("warning");
        } else {
          setUrgency("normal");
        }
      } else {
        // Time has passed
        setTimeLeft(null);
        setMessage("The reporting period for this month has ended.");
        // The interval will be cleared by the effect's logic or cleanup
        // Do not try to clear timerInterval from within calculateTimeLeft directly
        // as it might not be initialized on the first call.
        if (timerIntervalId) {
          // Check if intervalId is set before trying to clear
          clearInterval(timerIntervalId);
        }
      }
    };

    // Calculate immediately on mount
    calculateTimeLeft();

    // Set up interval to update every second, assign to timerIntervalId
    timerIntervalId = setInterval(calculateTimeLeft, 1000);

    // Cleanup interval on component unmount
    return () => clearInterval(timerIntervalId);
  }, []); // Empty dependency array ensures this runs only once on mount

  // --- TEMPORARY SIMPLIFIED OUTPUT (Commented out) ---
  // return (
  //   <div style={{ border: "2px solid red", padding: "10px", margin: "10px" }}>
  //     TIMER COMPONENT IS HERE
  //   </div>
  // );
  // --- END TEMPORARY ---

  // --- ORIGINAL OUTPUT ---
  const urgencyClasses = {
    normal: {
      bg: "bg-blue-100",
      border: "border-blue-300",
      text: "text-blue-800",
      digits: "text-blue-600",
    },
    warning: {
      bg: "bg-yellow-100",
      border: "border-yellow-400",
      text: "text-yellow-800",
      digits: "text-yellow-600",
    },
    critical: {
      bg: "bg-red-100",
      border: "border-red-400",
      text: "text-red-800",
      digits: "text-red-600",
    },
  };

  const currentClasses = urgencyClasses[urgency] || urgencyClasses.normal;

  return (
    <div
      className={`p-4 ${currentClasses.bg} border ${currentClasses.border} rounded-lg shadow-md text-center transition-colors duration-500 ease-in-out`}
    >
      <p className={`text-md font-medium ${currentClasses.text} mb-3`}>
        {message}
      </p>
      {timeLeft && (
        <div
          className={`flex justify-center items-center space-x-3 font-sans ${currentClasses.digits}`} // Use items-center for vertical alignment, adjust space
        >
          {Object.entries(timeLeft).map(([unit, value]) => (
            <React.Fragment key={unit}>
              <div className="flex flex-col items-center text-center w-14">
                {" "}
                {/* Adjust width if needed */}
                <span className="text-3xl font-bold leading-none">
                  {" "}
                  {/* Slightly smaller, bold, tight leading */}
                  {String(value).padStart(2, "0")}
                </span>
                <span className="text-[10px] uppercase tracking-wide mt-0.5">
                  {" "}
                  {/* Smaller text, slight margin top */}
                  {unit}
                </span>
              </div>
              {unit !== "seconds" && (
                <span className="text-2xl font-light self-center pb-2">:</span>
              )}{" "}
              {/* Lighter colon, align center, padding bottom */}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};

export default ReportCountdownTimer;
