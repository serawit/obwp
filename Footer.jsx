import React from "react";
import { Box, Typography, Container } from "@mui/material";

const Footer = () => {
  return (
    <Box
      component="footer"
      sx={{
        py: { xs: 2, sm: 3 }, // Responsive vertical padding
        px: { xs: 2, sm: 4 }, // Responsive horizontal padding
        bgcolor: "#00adef", // Background color
        mt: "auto", // Use "auto" margin-top to push to the bottom
      }}
    >
      <Container maxWidth="lg">
        <Typography variant="body2" color="text.primary" align="center">
          {"Copyright © "}
          {new Date().getFullYear()}
          {" OmoBank Web Portal."}
        </Typography>
      </Container>
    </Box>
  );
};

export default Footer;
