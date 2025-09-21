import React, { useState, useEffect } from "react";
import PropTypes from "prop-types";

const EventCountdownTimer = ({ title, eventName, targetDateTime }) => {
  const [timeLeft, setTimeLeft] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!targetDateTime) {
      setMessage("No countdown event set.");
      setTimeLeft(null);
      return;
    }

    const targetDate = new Date(targetDateTime);
    if (isNaN(targetDate.getTime())) {
      setMessage("Invalid target date/time for countdown.");
      setTimeLeft(null);
      return;
    }

    const calculateTimeLeft = () => {
      const now = new Date();
      const difference = targetDate.getTime() - now.getTime();

      if (difference > 0) {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
          (difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
        );
        const minutes = Math.floor(
          (difference % (1000 * 60 * 60)) / (1000 * 60)
        );
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);

        setTimeLeft({ days, hours, minutes, seconds });
        setMessage(eventName || "Countdown Event"); // Use eventName or a default
      } else {
        setTimeLeft(null);
        setMessage(
          `${eventName || "The event"} has started or already passed.`
        );
        clearInterval(timerInterval);
      }
    };

    calculateTimeLeft();
    const timerInterval = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timerInterval);
  }, [targetDateTime, eventName]); // Re-run effect if targetDateTime or eventName changes

  return (
    <div className="p-4 bg-gradient-to-r from-purple-100 to-indigo-100 border border-indigo-300 rounded-lg shadow-lg text-center">
      {title && (
        <h3 className="text-xl font-semibold text-indigo-800 mb-1">{title}</h3>
      )}
      <p className="text-md font-medium text-indigo-700 mb-3">{message}</p>
      {timeLeft && (
        <div className="flex justify-center items-center space-x-3 font-sans text-indigo-600">
          {Object.entries(timeLeft).map(([unit, value]) => (
            <React.Fragment key={unit}>
              <div className="flex flex-col items-center text-center w-16 bg-white/50 p-2 rounded shadow">
                <span className="text-3xl font-bold leading-none text-indigo-900">
                  {String(value).padStart(2, "0")}
                </span>
                <span className="text-[10px] uppercase tracking-wide mt-0.5 text-indigo-800">
                  {unit}
                </span>
              </div>
              {unit !== "seconds" && (
                <span className="text-3xl font-light self-center pb-2 text-indigo-400">
                  :
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};

// Define prop types for better component usage understanding
EventCountdownTimer.propTypes = {
  title: PropTypes.string,
  eventName: PropTypes.string,
  targetDateTime: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.instanceOf(Date),
  ]), // Can be ISO string or Date object
};

// Default props in case some are not provided
EventCountdownTimer.defaultProps = {
  title: "Upcoming Event",
  eventName: "Countdown",
  targetDateTime: null,
};

export default EventCountdownTimer;
