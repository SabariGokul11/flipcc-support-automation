import type { SystemMetrics, Sentiment } from '../types';

export class AnalyticsMonitor {
  private static currentMetrics: SystemMetrics = {
    firstContactResolutionRate: 74.2,
    avgResolutionTimeMinutes: 24.8,
    escalationRate: 15.5,
    apiSuccessRate: 98.4,
    sentimentTrends: {
      Happy: 24,
      Neutral: 45,
      Frustrated: 18,
      Angry: 9,
      EscalationRisk: 4
    },
    averageResponseTimeSeconds: 1.8,
    apiLatencies: [110, 145, 95, 230, 105, 120, 185],
    failedWorkflowsCount: 1,
    totalTicketsCreated: 142
  };

  private static onMetricsUpdatedCallback?: (metrics: SystemMetrics) => void;

  public static setOnMetricsUpdated(callback: (metrics: SystemMetrics) => void) {
    this.onMetricsUpdatedCallback = callback;
  }

  public static getMetrics(): SystemMetrics {
    return this.currentMetrics;
  }

  /**
   * Records a support interaction and updates operational metrics in real-time
   */
  public static recordInteraction(
    sentiment: Sentiment,
    isEscalated: boolean,
    isResolutionSuccess: boolean,
    apiCallLatencies: number[],
    isApiSuccess: boolean
  ) {
    const metrics = this.currentMetrics;

    // 1. Update Sentiment distribution
    switch (sentiment) {
      case 'Happy':
        metrics.sentimentTrends.Happy++;
        break;
      case 'Neutral':
        metrics.sentimentTrends.Neutral++;
        break;
      case 'Frustrated':
        metrics.sentimentTrends.Frustrated++;
        break;
      case 'Angry':
        metrics.sentimentTrends.Angry++;
        break;
      case 'Escalation risk':
        metrics.sentimentTrends.EscalationRisk++;
        break;
    }

    // 2. Adjust Escalation Rate dynamically
    const currentTotalInteractions = 
      metrics.sentimentTrends.Happy + 
      metrics.sentimentTrends.Neutral + 
      metrics.sentimentTrends.Frustrated + 
      metrics.sentimentTrends.Angry + 
      metrics.sentimentTrends.EscalationRisk;

    const totalEscalations = metrics.sentimentTrends.Angry + metrics.sentimentTrends.EscalationRisk;
    metrics.escalationRate = parseFloat(((totalEscalations / currentTotalInteractions) * 100).toFixed(1));

    // 3. Add API latencies
    if (apiCallLatencies.length > 0) {
      metrics.apiLatencies = [...metrics.apiLatencies, ...apiCallLatencies].slice(-20); // Keep last 20 elements
      
      const sum = metrics.apiLatencies.reduce((a, b) => a + b, 0);
      metrics.averageResponseTimeSeconds = parseFloat((sum / metrics.apiLatencies.length / 1000).toFixed(2));
    }

    // 4. Update workflow failure metric
    if (!isApiSuccess) {
      metrics.failedWorkflowsCount++;
    }

    // 5. Compute API Success Rate
    const totalCalls = metrics.apiLatencies.length + metrics.failedWorkflowsCount;
    metrics.apiSuccessRate = parseFloat((((totalCalls - metrics.failedWorkflowsCount) / totalCalls) * 100).toFixed(1));

    // 6. Update Ticket and Resolution stats
    if (isEscalated) {
      metrics.totalTicketsCreated++;
      metrics.firstContactResolutionRate = parseFloat(
        Math.max(50, metrics.firstContactResolutionRate - 0.5).toFixed(1)
      );
    } else if (isResolutionSuccess) {
      metrics.firstContactResolutionRate = parseFloat(
        Math.min(99.5, metrics.firstContactResolutionRate + 0.3).toFixed(1)
      );
      metrics.avgResolutionTimeMinutes = parseFloat(
        Math.max(10, metrics.avgResolutionTimeMinutes - 0.2).toFixed(1)
      );
    }

    if (this.onMetricsUpdatedCallback) {
      this.onMetricsUpdatedCallback({ ...metrics });
    }
  }

  /**
   * Resets metrics back to factory baseline for clean testing
   */
  public static resetMetrics() {
    this.currentMetrics = {
      firstContactResolutionRate: 74.2,
      avgResolutionTimeMinutes: 24.8,
      escalationRate: 15.5,
      apiSuccessRate: 98.4,
      sentimentTrends: {
        Happy: 24,
        Neutral: 45,
        Frustrated: 18,
        Angry: 9,
        EscalationRisk: 4
      },
      averageResponseTimeSeconds: 1.8,
      apiLatencies: [110, 145, 95, 230, 105, 120, 185],
      failedWorkflowsCount: 1,
      totalTicketsCreated: 142
    };

    if (this.onMetricsUpdatedCallback) {
      this.onMetricsUpdatedCallback({ ...this.currentMetrics });
    }
  }
}
