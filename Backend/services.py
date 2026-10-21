import chromadb

chroma_client = chromadb.PersistentClient(path="./chroma_data")

document_collection = chroma_client.get_or_create_collection(name="documents")


def chunk_text(text:str,chunk_size: int = 500,chunk_overlap: int = 50) -> list[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        chunks.append(chunk)
        start += chunk_size - chunk_overlap
    return chunks

def store_chunks_in_chroma(chunks: list[str], filename: str, doc_id: str):
   
    if not chunks:
        return
    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [{"filename": filename, "doc_id": doc_id, "chunk_index": i} for i in range(len(chunks))]
    document_collection.add(
        documents=chunks,
        metadatas=metadatas,
        ids=ids
    )
def query_chroma(query_text: str, n_results: int = 3):
    """
    Finds the top `n_results` most semantically similar chunks to `query_text`.
    """
    results = document_collection.query(
        query_texts=[query_text],
        n_results=n_results
    )
    return results
