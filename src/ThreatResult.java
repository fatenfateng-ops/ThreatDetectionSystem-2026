public class ThreatResult {

    private String input;
    private int riskScore;
    private String riskLevel;
    private String status;
    private String reason;

    public ThreatResult(String input, int riskScore,
                        String riskLevel, String status,
                        String reason) {

        this.input = input;
        this.riskScore = riskScore;
        this.riskLevel = riskLevel;
        this.status = status;
        this.reason = reason;
    }

    public String getInput() {
        return input;
    }

    public int getRiskScore() {
        return riskScore;
    }

    public String getRiskLevel() {
        return riskLevel;
    }

    public String getStatus() {
        return status;
    }

    public String getReason() {
        return reason;
    }
}
