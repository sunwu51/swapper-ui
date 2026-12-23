import { WatchForm } from "./forms/WatchForm";
import { OuterWatchForm } from "./forms/OuterWatchForm";
import { TraceFrom } from "./forms/TraceForm";
import { LineWatchForm } from "./forms/LineWatchForm";
import { MonitorForm } from "./forms/MonitorForm";

export default function Watch() {
    return <div>
        <WatchForm />
        <OuterWatchForm />
        <TraceFrom />
        <LineWatchForm />
        <MonitorForm />
    </div>
}
