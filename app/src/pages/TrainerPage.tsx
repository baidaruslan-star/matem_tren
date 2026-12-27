import { useEffect } from "react";
import { rememberRecent } from "../services/recent";
import { loadTrainer } from "../services/trainers";
import { TrainerView } from "../trainers/core/TrainerView";
import { useLoaded } from "./useLoaded";

export function TrainerPage({ id }: { id: string }) {
  const trainer = useLoaded(() => loadTrainer(id));

  const title = typeof trainer === "object" ? `${trainer.title}, тренажер, ${trainer.grade} клас` : "Тренажери з математики";
  useEffect(() => {
    document.title = title;
  }, [title]);

  const isLoaded = typeof trainer === "object";
  useEffect(() => {
    if (isLoaded) rememberRecent(`#/trainer/${id}`);
  }, [isLoaded, id]);

  if (trainer === "loading") return <p role="status">Завантажую тренажер…</p>;
  if (trainer === "missing") return <p role="alert">Такого тренажера немає.</p>;
  if (trainer === "failed") return <p role="alert">Не вдалося завантажити тренажер. Перевір інтернет і онови сторінку.</p>;
  return <TrainerView id={id} trainer={trainer} />;
}
