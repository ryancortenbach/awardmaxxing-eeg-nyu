import postgres from 'postgres';

export function openOnboardingPainDatabase(url) {
  return postgres(url, { ssl: 'verify-full', max: 2, connect_timeout: 8, idle_timeout: 20, onnotice() {} });
}

export function createOnboardingPainStore(sql) {
  let nextPrune = 0;
  return {
    async record({ eventId, attemptId, event, value, occurredAt }) {
      await sql`
        insert into awardmaxxing_insights.pain_events (event_id, attempt_id, event, value, occurred_at)
        values (${eventId}, ${attemptId}, ${event}, ${value}, ${new Date(occurredAt)})
        on conflict (event_id) do nothing
      `;
      const now = Date.now();
      if (now < nextPrune) return;
      nextPrune = now + 86_400_000;
      try {
        await sql`delete from awardmaxxing_insights.pain_events where occurred_at < now() - interval '90 days'`;
      } catch {
        nextPrune = Date.now() + 60_000;
        console.error('Could not prune expired onboarding pain-point events.');
      }
    },
  };
}
