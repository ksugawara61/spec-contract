import { type FormEvent, useState } from "react";

export type TodoFormProps = { onSubmit: (title: string) => void };

export const TodoForm = ({ onSubmit }: TodoFormProps) => {
  const [title, setTitle] = useState("");
  const [error, setError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title === "") {
      setError(true);
      return;
    }
    onSubmit(title);
    setTitle("");
  };
  return (
    <form onSubmit={submit}>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      {error && <p role="alert">Title is required</p>}
      <button type="submit">Add</button>
    </form>
  );
};
