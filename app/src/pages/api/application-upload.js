import { handleUpload } from "@vercel/blob/client";

import { applicationsClosedMessage, isApplicationSubmissionAccepted } from "@/lib/applicationDeadline";
import { applicationUploadFields } from "@/lib/applicationFormConfig";

const uploadFieldMap = new Map(applicationUploadFields.map((field) => [field.name, field]));

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed." });
  }

  try {
    const jsonResponse = await handleUpload({
      body: request.body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = clientPayload ? JSON.parse(clientPayload) : {};
        const field = uploadFieldMap.get(payload.fieldName);

        if (!isApplicationSubmissionAccepted()) {
          throw new Error(applicationsClosedMessage);
        }

        if (!field) {
          throw new Error("Unknown upload field.");
        }

        const submissionId = typeof payload.submissionId === "string" ? payload.submissionId : "";
        if (!/^[0-9a-f-]{36}$/i.test(submissionId) || !pathname.startsWith(`applications/${submissionId}/${field.name}-`)) {
          throw new Error("Invalid upload path.");
        }

        // A retry reuses the same submission ID and path, so it may overwrite its own earlier upload.
        return {
          allowOverwrite: true,
          allowedContentTypes: field.allowedContentTypes,
          maximumSizeInBytes: field.maxBytes,
          tokenPayload: JSON.stringify({
            fieldName: field.name,
            submissionId,
          }),
        };
      },
      onUploadCompleted: async () => {},
    });

    return response.status(200).json(jsonResponse);
  } catch (error) {
    return response.status(400).json({ error: error.message || "Upload failed." });
  }
}
