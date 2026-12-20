"use client";

import { useId } from "react";
import styles from "./participant-search.module.css";

type ParticipantSearchProps = {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
};

export function ParticipantSearch({ value, onChange, resultCount }: ParticipantSearchProps) {
  const id = useId();

  return (
    <div className={styles.search} role="search" aria-label="Buscar participantes">
      <label htmlFor={id}>Buscar por nombre, tipo o número de boleta</label>
      <div className={styles.controls}>
        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Ej.: Diana, león o lobo 151"
          autoComplete="off"
          aria-describedby={`${id}-results`}
        />
        {value && (
          <button type="button" onClick={() => onChange("")}>Limpiar</button>
        )}
      </div>
      <p id={`${id}-results`} role="status" aria-atomic="true">
        {resultCount} {resultCount === 1 ? "participante" : "participantes"}
      </p>
    </div>
  );
}
