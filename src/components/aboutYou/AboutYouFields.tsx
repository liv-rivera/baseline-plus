import {
  type AboutYou,
  ACTIVITIES,
  type Choice,
  CONDITIONS,
  EXERCISE_FREQUENCIES,
  GOALS,
  OTHER_CONDITIONS_MAX,
} from "@/lib/aboutYou";
import styles from "./AboutYouFields.module.css";

/** Tappable choices: checkboxes for "pick any", radio buttons for "pick one". */
export function Choices({
  legend,
  hint,
  name,
  choices,
  selected,
  single = false,
}: {
  legend: string;
  hint?: string;
  name: string;
  choices: Choice[];
  selected: string[];
  single?: boolean;
}) {
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      <div className={styles.chips}>
        {choices.map(({ id, label }) => (
          <label key={id} className={styles.chip}>
            <input
              className={styles.box}
              type={single ? "radio" : "checkbox"}
              name={name}
              value={id}
              defaultChecked={selected.includes(id)}
            />
            {label}
          </label>
        ))}
        {single && (
          // A radio button can't be unticked, so this is how an answer is cleared.
          <label className={styles.chip}>
            <input className={styles.box} type="radio" name={name} value="" />
            Rather not say
          </label>
        )}
      </div>
    </fieldset>
  );
}

export function PersonalFields({ answers }: { answers: AboutYou }) {
  return (
    <div className={styles.fields}>
      <label className={styles.text}>
        <span>What year were you born?</span>
        <small>Age can affect your recovery and performance.</small>
        <input
          className={styles.year}
          name="birthYear"
          inputMode="numeric"
          autoComplete="bday-year"
          maxLength={4}
          placeholder="1994"
          defaultValue={answers.birthYear ?? ""}
        />
      </label>
      <Choices
        legend="Do you live with any of these conditions?"
        hint="Pick any that fit, or leave them all blank."
        name="conditions"
        choices={CONDITIONS}
        selected={answers.conditions}
      />
      <label className={styles.text}>
        <span>Do you have any other conditions?</span>
        <input name="otherConditions" maxLength={OTHER_CONDITIONS_MAX} defaultValue={answers.otherConditions} />
      </label>
    </div>
  );
}

export function FitnessFields({ answers }: { answers: AboutYou }) {
  return (
    <div className={styles.fields}>
      <Choices
        legend="What would you like from Baseline+?"
        hint="Pick as many as you like."
        name="goals"
        choices={GOALS}
        selected={answers.goals}
      />
      <Choices legend="What do you do to stay active?" name="activities" choices={ACTIVITIES} selected={answers.activities} />
      <Choices
        legend="How often do you exercise right now?"
        name="exerciseFrequency"
        choices={EXERCISE_FREQUENCIES}
        selected={answers.exerciseFrequency ? [answers.exerciseFrequency] : []}
        single
      />
    </div>
  );
}
