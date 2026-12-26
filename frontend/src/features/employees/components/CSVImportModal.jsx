import { useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { Upload } from "lucide-react";
import { Button, FormActions, Notice } from "../../../shared/components/DesignSystem";
import Modal from "../../../shared/components/Modal";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import {
  previewCsvThunk,
  importCsvThunk,
  clearCsvState,
} from "../employeeSlice";

const MAX_FILE_SIZE = 1024 * 1024; // 1 MB
const EXPECTED_HEADERS =
  "name,email,employeeId,department,designation,joiningDate,workSchedule";

const previewColumns = [
  ["name", "Name"], ["email", "Email"], ["employeeId", "Employee ID"], ["department", "Department"],
  ["designation", "Job title"], ["joiningDate", "Joining date"], ["workSchedule", "Work schedule"],
];

const CSVImportModal = ({ isOpen, onClose, onImportSuccess }) => {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const { csvPreview, csvLoading, actionError } = useSelector(
    (state) => state.employees
  );

  const [selectedFile, setSelectedFile] = useState(null);
  const [localError, setLocalError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleClose = () => {
    if (csvLoading) return;
    setSelectedFile(null);
    setLocalError("");
    setConfirmOpen(false);
    dispatch(clearCsvState());
    onClose();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    setLocalError("");
    dispatch(clearCsvState());

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setLocalError("Please upload a valid .csv file.");
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setLocalError("File size exceeds the 1 MB maximum limit.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    await dispatch(previewCsvThunk(file));
  };

  const handleConfirmImport = async () => {
    if (!selectedFile) return;

    const result = await dispatch(importCsvThunk(selectedFile));
    setConfirmOpen(false);

    if (importCsvThunk.fulfilled.match(result)) {
      toast.success("Employees imported successfully.");
      if (onImportSuccess) onImportSuccess();
      handleClose();
    } else {
      toast.error(result.payload || "CSV import failed.");
    }
  };

  const validCount = csvPreview?.validCount ?? csvPreview?.validRows ?? 0;
  const invalidCount = csvPreview?.invalidCount ?? csvPreview?.invalidRows ?? 0;
  const validationErrors = csvPreview?.errors ?? [];
  const previewRows = (csvPreview?.rows ?? csvPreview?.preview ?? []).slice(0, 20);
  const hasValidationErrors = invalidCount > 0 || validationErrors.length > 0;
  const canImport = Boolean(
    selectedFile && csvPreview && !hasValidationErrors && validCount > 0
  );

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleClose} title="Import employees from CSV" size="xl">
        <div className="space-y-4 text-sm">
          <div>
            <p>Use these column names in the first row. The name and email columns are required, the rest are optional. Up to 500 rows and 1 MB.</p>
            <code className="mt-2 block rounded-md bg-slate-100 px-2.5 py-1.5 text-xs break-all">{EXPECTED_HEADERS}</code>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input ref={fileInputRef} type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={handleFileChange} className="hidden" />
            <Button onClick={() => fileInputRef.current?.click()} disabled={csvLoading}><Upload className="h-3.5 w-3.5" />{selectedFile ? "Choose another file" : "Choose CSV file"}</Button>
            {selectedFile && <span className="text-slate-600">{selectedFile.name}, {(selectedFile.size / 1024).toFixed(1)} KB</span>}
            {csvLoading && <span role="status" className="text-slate-500">Checking the file</span>}
          </div>

          {(localError || actionError) && <Notice tone="danger">{localError || actionError}</Notice>}

          {csvPreview && (
            <>
              <p role="status" className="font-medium">
                {validCount} {validCount === 1 ? "row is" : "rows are"} ready to import{invalidCount > 0 ? `, ${invalidCount} ${invalidCount === 1 ? "needs" : "need"} fixing` : ""}.
              </p>
              {validationErrors.length > 0 && (
                <Notice tone="danger">
                  <p className="font-medium">Nothing is imported until these are fixed:</p>
                  <ul className="mt-1 max-h-36 list-inside list-disc space-y-0.5 overflow-y-auto">
                    {validationErrors.map((err, idx) => <li key={idx}>{typeof err === "string" ? err : `Row ${err.row ?? idx + 1}: ${err.message || err.error}`}</li>)}
                  </ul>
                </Notice>
              )}
              {previewRows.length > 0 && (
                <div>
                  <div className="ui-scroll max-h-64 overflow-auto rounded-lg border border-slate-200">
                    <table className="ui-table">
                      <thead><tr>{previewColumns.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
                      <tbody>{previewRows.map((row, idx) => <tr key={idx}>{previewColumns.map(([key]) => <td key={key} className="whitespace-nowrap">{row[key] || <span className="text-slate-400">—</span>}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                  {validCount + invalidCount > previewRows.length && <p className="mt-1 text-xs text-slate-500">Showing the first {previewRows.length} rows.</p>}
                </div>
              )}
            </>
          )}

          <FormActions>
            <Button onClick={handleClose} disabled={csvLoading}>Cancel</Button>
            <Button variant="primary" onClick={() => setConfirmOpen(true)} disabled={!canImport || csvLoading}>{canImport ? `Import ${validCount} ${validCount === 1 ? "employee" : "employees"}` : "Import"}</Button>
          </FormActions>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmImport}
        title={`Import ${validCount} ${validCount === 1 ? "employee" : "employees"}?`}
        message="Accounts are created with the Employee role. No invites are sent."
        confirmLabel="Import"
        variant="primary"
        loading={csvLoading}
      />
    </>
  );
};

export default CSVImportModal;
