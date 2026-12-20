import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { WithId } from '../types'

interface DocState<T> {
  data: WithId<T> | null
  loading: boolean
  fromCache: boolean
  error: string | null
}

interface CollectionState<T> {
  docs: WithId<T>[]
  loading: boolean
  fromCache: boolean
  error: string | null
}

export function useDoc<T>(path: string | null): DocState<T> {
  const [state, setState] = useState<DocState<T>>({
    data: null,
    loading: Boolean(path),
    fromCache: false,
    error: null,
  })

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, fromCache: false, error: null })
      return
    }
    setState((s) => ({ ...s, loading: true }))
    return onSnapshot(
      doc(db, path),
      (snapshot) => {
        setState({
          data: snapshot.exists()
            ? ({ id: snapshot.id, ...snapshot.data() } as WithId<T>)
            : null,
          loading: false,
          fromCache: snapshot.metadata.fromCache,
          error: null,
        })
      },
      (error) => {
        setState({ data: null, loading: false, fromCache: true, error: error.message })
      },
    )
  }, [path])

  return state
}

export function useCollection<T>(path: string | null, orderField?: string): CollectionState<T> {
  const [state, setState] = useState<CollectionState<T>>({
    docs: [],
    loading: Boolean(path),
    fromCache: false,
    error: null,
  })

  useEffect(() => {
    if (!path) {
      setState({ docs: [], loading: false, fromCache: false, error: null })
      return
    }
    setState((s) => ({ ...s, loading: true }))
    const ref = collection(db, path)
    const source = orderField ? query(ref, orderBy(orderField)) : ref
    return onSnapshot(
      source,
      (snapshot) => {
        setState({
          docs: snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as WithId<T>),
          loading: false,
          fromCache: snapshot.metadata.fromCache,
          error: null,
        })
      },
      (error) => {
        setState({ docs: [], loading: false, fromCache: true, error: error.message })
      },
    )
  }, [path, orderField])

  return state
}
