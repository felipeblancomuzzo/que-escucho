import { useCallback, useEffect, useState } from 'react'
import { hasBackend } from '../lib/supabase'
import { fetchMyMemberships, joinGroup, leaveGroup } from '../services/db'

/**
 * En qué grupos estás (y si sos quien lo creó). Unirse y salir se ve al instante;
 * si la base falla, vuelve atrás.
 */
export function useMemberships(userId) {
  const [roles, setRoles] = useState({}) // { groupId: 'admin' | 'member' }
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    if (!hasBackend || !userId) { setRoles({}); setLoaded(true); return }
    try { setRoles(await fetchMyMemberships(userId)) } catch (e) { console.warn(e) } finally { setLoaded(true) }
  }, [userId])

  useEffect(() => { setLoaded(false); refresh() }, [refresh])

  const isMember = useCallback((groupId) => Boolean(roles[groupId]), [roles])

  const set = (groupId, role) => setRoles((r) => {
    const next = { ...r }
    if (role) next[groupId] = role; else delete next[groupId]
    return next
  })

  const join = useCallback(async (groupId) => {
    set(groupId, 'member')
    try { await joinGroup(groupId, userId); return true } catch (e) { console.warn(e); set(groupId, null); return false }
  }, [userId])

  const leave = useCallback(async (groupId) => {
    const before = roles[groupId]
    set(groupId, null)
    try { await leaveGroup(groupId, userId); return true } catch (e) { console.warn(e); set(groupId, before); return false }
  }, [userId, roles])

  return { roles, loaded, isMember, join, leave, refresh, markAdmin: (id) => set(id, 'admin') }
}
