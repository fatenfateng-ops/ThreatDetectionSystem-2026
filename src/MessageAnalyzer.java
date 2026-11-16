public class MessageAnalyzer {

    public ThreatResult analyze(String message) {

        int score = 0;
        String reason = "";

        // Check if message is empty
        if (message == null || message.trim().isEmpty()) {
            return new ThreatResult(
                message, 0, "Unknown",
                "Not Verified", "Empty message"
            );
        }

        // Rule 1: Check urgent words
        if (message.toLowerCase().contains("urgent")
                || message.toLowerCase().contains("immediately")) {
            score += 15;
            reason += "Urgent language; ";
        }

        // Rule 2: Check password requests
        if (message.toLowerCase().contains("password")) {
            score += 25;
            reason += "Password request; ";
        }

        // Rule 3: Check suspicious links
        if (message.toLowerCase().contains("http://")
                || message.toLowerCase().contains("free-prize")) {
            score += 20;
            reason += "Suspicious link; ";
        }

        // Rule 4: Check account verification requests
        if (message.toLowerCase().contains("verify your account")) {
            score += 20;
            reason += "Account verification request; ";
        }

        // Determine risk level
        String riskLevel;

        if (score < 30) {
            riskLevel = "Low";
        } else if (score < 60) {
            riskLevel = "Medium";
        } else {
            riskLevel = "High";
        }

        // Set reason if no suspicious rule was detected
        if (reason.isEmpty()) {
            reason = "No suspicious rules detected";
        }

        return new ThreatResult(
            message, score, riskLevel,
            "Verified", reason
        );
    }
}
