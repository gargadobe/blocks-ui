# Security

Do not disclose exploitable vulnerabilities in public issues. Use the repository's private vulnerability reporting feature when enabled, or contact the maintainers through GitHub to arrange a private channel.

Only install code from trusted registries. Registry path validation prevents accidental writes outside the project, but does not make installed JavaScript trustworthy. Review code before execution.

Website source, layouts, fragments, and Markdown are trusted build inputs. Sanitize untrusted CMS/user content before ingestion. The contact-form preview does not submit data; production forms need server-side validation, abuse protection, and an HTTPS backend.

Do not run the development server exposed to untrusted networks. It is local development tooling, not a production server.
