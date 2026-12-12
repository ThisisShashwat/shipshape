import type { ProgramPack } from "../../model/program.ts";

type Props = {
	/** The programs there are, once their file has loaded: none until then. */
	programs: readonly ProgramPack[];
	/** The id chosen, empty for none. */
	value: string;
	onChange: (id: string) => void;
};

/**
 * Which program's own rules are checked as well as the universal ones. Until the rules of the
 * programs have loaded a program that was chosen before cannot be named, so the choice waits; an id
 * no program has (one that was removed) reads as no program.
 */
export function ProgramChoice({ programs, value, onChange }: Props) {
	const loading = programs.length === 0 && value !== "";
	const chosen = programs.some((pack) => pack.id === value) ? value : "";
	return (
		<>
			<label>
				Program rules (optional)
				<select
					value={chosen}
					disabled={loading}
					aria-describedby="program-hint"
					onChange={(event) => onChange(event.currentTarget.value)}
				>
					<option value="">
						{loading
							? "Loading the programs…"
							: "None: the universal rules only"}
					</option>
					{programs.map((pack) => (
						<option key={pack.id} value={pack.id}>
							{pack.name}
						</option>
					))}
				</select>
			</label>
			<p id="program-hint" class="small">
				Also checks the rules of one program, shown under its name.
			</p>
		</>
	);
}
