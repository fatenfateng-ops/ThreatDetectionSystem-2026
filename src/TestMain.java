public class TestMain {

    public static void main(String[] args) {

        URLAnalyzer urlAnalyzer = new URLAnalyzer();
        MessageAnalyzer messageAnalyzer = new MessageAnalyzer();

        System.out.println("===== URL ANALYSIS =====");

        ThreatResult urlResult =
            urlAnalyzer.analyze("http://free-prize.com");

        System.out.println("Input: " + urlResult.getInput());
        System.out.println("Score: " + urlResult.getRiskScore());
        System.out.println("Risk Level: " + urlResult.getRiskLevel());
        System.out.println("Status: " + urlResult.getStatus());
        System.out.println("Reason: " + urlResult.getReason());

        System.out.println("\n===== MESSAGE ANALYSIS =====");

        ThreatResult messageResult =
            messageAnalyzer.analyze(
                "Urgent! Verify your account and enter your password."
            );

        System.out.println("Input: " + messageResult.getInput());
        System.out.println("Score: " + messageResult.getRiskScore());
        System.out.println("Risk Level: " + messageResult.getRiskLevel());
        System.out.println("Status: " + messageResult.getStatus());
        System.out.println("Reason: " + messageResult.getReason());
    }
}