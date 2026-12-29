import { getRequestSession } from "@/lib/auth-session";
import { getDatabasePool } from "@/lib/database";
export async function GET(request: Request) {
  try {
    const session = await getRequestSession(request.headers);
    if (!session) return new Response(null, { status: 401 });
    const { rows } = await getDatabasePool().query(
      `SELECT
    COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.date) FROM (
      SELECT metric_date::text AS date, steps,move_calories AS move_kcal,rest_minutes,breathwork_minutes,readiness_score,source,manually_corrected,created_at,updated_at,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('type',metric_type,'name',name,'duration_minutes',duration_minutes,'quantity',quantity) ORDER BY created_at,id)
       FROM metric_contributions WHERE daily_metric_id=m.id),'[]') AS contributions
      FROM daily_metrics m WHERE user_id=$1) d),'[]') AS metrics,
    COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.date) FROM (
      SELECT local_date::text AS date,energy,soreness,note,updated_at,
      COALESCE((SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('field_id',a.field_id,'field',f.label,'score',CASE WHEN f.kind<>'number' THEN a.score END,'yes_no',a.yes_no,
        'number',a.number,'range',CASE WHEN f.kind='number' THEN a.score END,'tags',a.tags,'note',a.note)) ORDER BY f.position,f.label)
       FROM check_in_answers a JOIN check_in_fields f ON f.id=a.field_id AND f.user_id=a.user_id
       WHERE a.user_id=ci.user_id AND a.local_date=ci.local_date),'[]') AS answers
      FROM daily_check_ins ci WHERE user_id=$1) c),'[]') AS check_ins,
    COALESCE((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.position,f.label) FROM (
      SELECT id,label,kind,score_labels,unit,goal,position,preset,prompt_metrics,retired_at IS NOT NULL AS hidden,created_at
      FROM check_in_fields WHERE user_id=$1) f),'[]') AS check_in_fields,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('date',local_date::text,'metric',metric_key,'value',value,'unit',unit,'computed_at',computed_at)
      ORDER BY local_date,metric_key) FROM daily_metric_aggregates WHERE user_id=$1),'[]') AS daily_readings,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('date',local_date::text,'symptom',symptom,'severity',severity,'source',source)
      ORDER BY local_date,symptom) FROM imported_symptoms WHERE user_id=$1),'[]') AS imported_symptoms,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('date',local_date::text,'started_at',started_at,'name',activity_type,
      'duration_minutes',round(duration_seconds/60.0),'distance_meters',distance_meters,'average_heart_rate_bpm',average_heart_rate_bpm,'source',import_source) ORDER BY started_at)
      FROM activities WHERE user_id=$1 AND import_source IS NOT NULL),'[]') AS workouts,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('analysis',analysis,'method_version',method_version,'as_of',as_of::text,'result',result,'computed_at',computed_at)
      ORDER BY analysis) FROM analysis_results WHERE user_id=$1),'[]') AS analysis_results,
    (SELECT jsonb_build_object('birth_year',birth_year,'conditions',conditions,'other_conditions',other_conditions,'goals',goals,
      'activities',activities,'exercise_frequency',exercise_frequency,'updated_at',updated_at)
      FROM about_you WHERE user_id=$1) AS about_you,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('name',name,'date',event_date::text,'start_time',to_char(start_time,'HH24:MI'),'place',place,
      'plan',plan,'outcome',outcome,'next_time',next_time,'updated_at',updated_at) ORDER BY event_date,created_at)
      FROM event_plans WHERE user_id=$1),'[]') AS event_plans,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('date',workout_date::text,'activity',activity,'name',name,'minutes',minutes,'hard',hard,'done',done,
      'lighter_version',lighter_title,'lighter_minutes',lighter_minutes,'from_calendar',calendar_event IS NOT NULL,'removed',hidden,'updated_at',updated_at) ORDER BY workout_date,created_at)
      FROM planned_workouts WHERE user_id=$1),'[]') AS planned_workouts,
    (SELECT jsonb_build_object('turned_on',enabled,'how_it_affects_me',affects,'what_i_limit_or_avoid',limits,'what_helps',helps,
      'added_from_records',include,'updated_at',updated_at)
      FROM coach_notes WHERE user_id=$1) AS notes_for_coach_or_doctor,
    jsonb_build_object(
      'turned_on',COALESCE((SELECT enabled FROM usage_choices WHERE user_id=$1),true),
      'days',COALESCE((SELECT jsonb_agg(jsonb_build_object('date',day::text,'used',used) ORDER BY day) FROM (
        SELECT day,jsonb_agg(feature ORDER BY feature) AS used FROM usage_days WHERE user_id=$1 GROUP BY day) u),'[]')) AS usage_counts`,
      [session.user.id],
    );
    return Response.json(
      {
        version: 1,
        units: {
          steps: "count",
          move_kcal: "active kcal",
          rest_minutes: "minutes",
          breathwork_minutes: "minutes",
          readiness_score: "source score 0–100",
          energy: "rating 1–5",
          soreness: "rating 1–5",
          check_in_answers:
            "score 1–5 described by the field's score_labels (faces fields: 1–4 for 😞 😐 🙂 😃, also described by score_labels); number in the field's unit (fluids in L or US fl oz); range 1–4 when a fluid amount was given as a range instead of a number (under 1, 1 to 2, 2 to 3, 3 or more L; under 32, 32 to 64, 64 to 96, 96 or more oz); a field's goal is the daily amount you set for yourself, in its unit",
          daily_readings:
            "hrv_sdnn in ms (Apple Health), hrv_rmssd in ms (Garmin, Oura), resting_heart_rate in bpm; one value per day from the latest import; high_heart_rate_alerts is a count",
          usage_counts: "which parts of Baseline+ you used on each UTC date; nothing you entered",
          imported_symptoms: "severity 1 (none) to 5 (severe), or null when it was logged without one",
        },
        date_convention: "Source local calendar date (YYYY-MM-DD)",
        ...rows[0],
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
          "Content-Disposition": 'attachment; filename="baseline-records.json"',
        },
      },
    );
  } catch {
    console.error("Unable to export account records.");
    return Response.json(
      { error: "Could not export your records. Please try again." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
