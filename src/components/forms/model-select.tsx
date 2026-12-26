import { modelsByGeneration, OTHER_MODEL } from "@/domain/iphone-models";

export function ModelOptions() {
  return (
    <>
      {modelsByGeneration().map(({ generation, models }) => (
        <optgroup key={generation} label={generation}>
          {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </optgroup>
      ))}
      <option value={OTHER_MODEL}>Otro modelo o no sé cuál es</option>
    </>
  );
}
