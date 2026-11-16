import java.net.URI;

public class URLAnalyzer {

    public ThreatResult analyze(String input) {

        int score = 0;
        String reason = "";

        // Check if URL is empty
        if (input == null || input.trim().isEmpty()) {
            return new ThreatResult(
                input, 0, "Unknown",
                "Not Verified", "Empty URL"
            );
        }

        try {

            // Parse the URL
            URI uri = new URI(input.trim());

            String protocol = uri.getScheme();
            String host = uri.getHost();

            // Validate URL format
            if (protocol == null || host == null || host.isEmpty()
                    || (!protocol.equalsIgnoreCase("http")
                    && !protocol.equalsIgnoreCase("https"))) {

                return new ThreatResult(
                    input, 0, "Unknown",
                    "Not Verified", "Invalid URL format"
                );
            }

            // Rule 1: Check HTTP protocol
            if (protocol.equalsIgnoreCase("http")) {
                score += 10;
                reason += "Uses HTTP; ";
            }

            // Rule 2: Check IP address
            if (host.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) {
                score += 25;
                reason += "Uses IP address; ";
            }

            // Rule 3: Check suspicious keywords
            if (host.contains("free-prize")
                    || host.contains("verify-account")) {
                score += 20;
                reason += "Suspicious keywords; ";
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
                input, score, riskLevel,
                "Verified", reason
            );

        } catch (Exception e) {

            return new ThreatResult(
                input, 0, "Unknown",
                "Not Verified", "Invalid URL format"
            );
        }
    }
}