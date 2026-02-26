import React, { useState, useEffect } from "react";

export default function FolderSelector({ folders, selectedFolderIds = [], onChange }) {
  const [selected, setSelected] = useState(selectedFolderIds || []);

  // sync selectedFolderIds from parent
  useEffect(() => {
    setSelected(selectedFolderIds || []);
  }, [selectedFolderIds]);

  const toggleFolder = (id) => {
    // Convert id to number if your folder IDs are numbers
    const folderId = typeof folders[0]?.id === "number" ? Number(id) : id;

    let newSelected;
    if (selected.includes(folderId)) {
      newSelected = selected.filter(f => f !== folderId);
    } else {
      newSelected = [...selected, folderId];
    }

    setSelected(newSelected);
    onChange(newSelected);
  };

  return (
    <div className="border rounded p-2">
      <div className="flex flex-wrap gap-1 mb-2">
        {selected.map(id => {
          const folder = folders.find(f => f.id === id);
          return folder ? (
            <span key={id} className="bg-blue-600 text-white px-2 py-1 rounded flex items-center gap-1">
              {folder.name}
              <button type="button" onClick={() => toggleFolder(id)}>×</button>
            </span>
          ) : null;
        })}
      </div>

      <select
        value=""
        onChange={(e) => toggleFolder(e.target.value)}
        className="w-full border rounded px-2 py-1"
      >
        <option value="" disabled>Select folder...</option>
        {folders
          .filter(f => !selected.includes(f.id))
          .map(f => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
      </select>
    </div>
  );
}
