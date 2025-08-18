// src/components/KpiCard.jsx
import React from "react";
import PropTypes from "prop-types";
import { Paper, Box, Typography, Skeleton } from "@mui/material";

export default function KpiCard({
  label,
  value,
  changePct,
  suffix,
  loading,
  onClick,
  clickable = false,
}) {
  const handleKey = (e) => {
    if (!clickable) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  };

  const Wrapper = ({ children }) => (
    <Paper
      variant="outlined"
      tabIndex={clickable ? 0 : undefined}
      role={clickable ? "button" : undefined}
      onClick={clickable ? onClick : undefined}
      onKeyDown={handleKey}
      sx={{
        p: 2,
        borderRadius: 3,
        cursor: clickable ? "pointer" : "default",
        "&:hover": clickable ? { boxShadow: 3 } : undefined,
        outline: "none",
      }}
      aria-label={clickable ? `${label} – klicken zum Öffnen` : label}
    >
      {children}
    </Paper>
  );

  return (
    <Wrapper>
      <Typography variant="caption" sx={{ opacity: 0.7 }}>
        {label}
      </Typography>

      <Box sx={{ mt: 0.5, display: "flex", alignItems: "baseline", gap: 1 }}>
        {loading ? (
          <Skeleton width={80} height={36} />
        ) : (
          <Typography variant="h4" component="div">
            {value}
            {suffix ?? ""}
          </Typography>
        )}
      </Box>

      {typeof changePct === "number" && !loading && (
        <Typography
          variant="body2"
          sx={{ mt: 0.5, color: changePct >= 0 ? "success.main" : "error.main" }}
          aria-live="polite"
        >
          {changePct >= 0 ? "▲" : "▼"} {Math.abs(changePct).toFixed(1)}%
        </Typography>
      )}
    </Wrapper>
  );
}

KpiCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  changePct: PropTypes.number,
  suffix: PropTypes.string,
  loading: PropTypes.bool,
  onClick: PropTypes.func,
  clickable: PropTypes.bool,
};
