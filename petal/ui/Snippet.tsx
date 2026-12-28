import { Button } from "./Button";
import { copyText } from "./copyText";
import { toast } from "./Toast";
import "./wayfinding.css";

/** A short piece of code to read and to copy. */
export function Snippet({ code, label = "Copy the code" }: { code: string; label?: string }) {
  const copy = async (): Promise<void> => {
    try {
      await copyText(code);
    } catch {
      throw new Error("That could not be copied. Select the code and copy it yourself.");
    }
    toast("Copied");
  };
  return (
    <div className="snippet">
      <pre>
        <code>{code}</code>
      </pre>
      <Button label={label} onPress={copy}>
        Copy
      </Button>
    </div>
  );
}
