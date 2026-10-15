"""Document intake pipeline.

Stages (each timed and recorded on the DocumentRecord):

    receive -> hash -> parse -> clean -> detect_lang -> classify -> disclosures
            -> entities -> chunk -> grade_and_route

Embedding and indexing run on the GPU server in the local deployment
(see docs/pipeline-spec.md); this package stops at chunks so it runs anywhere.
"""

