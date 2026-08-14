import { Link } from "react-router-dom";
import { ReportView } from "../components/report/ReportView";
import { ExportBar } from "../export/ExportBar";
import { SAMPLE_REPORT } from "../lib/sampleReport";
import { Notice } from "../components/ui";

export function SamplePage() {
  return (
    <div className="stack-lg">
      <div className="container no-print">
        <Notice>
          <strong>This is a sample.</strong> It's built from a fictional homeowners policy
          so you can see the format before paying.{" "}
          <Link to="/upload">Upload your own policy</Link> to get one for your document.
        </Notice>
      </div>

      <ReportView result={SAMPLE_REPORT} stamped toolbarSlot={<ExportBar result={SAMPLE_REPORT} />} />

      <div className="container center no-print">
        <Link to="/upload" className="btn btn-lg">
          Run this on your policy
        </Link>
      </div>
    </div>
  );
}
