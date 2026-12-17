import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { fetchMyAttendance, fetchEmployeeAttendance, fetchDailyAttendance } from './services/attendanceService';
const currentMonth = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit'}).format(new Date());
export const getAttendanceThunk = createAsyncThunk('attendance/get',async ({employeeId,month},{rejectWithValue}) => { try { const response = employeeId === 'me' ? await fetchMyAttendance(month) : await fetchEmployeeAttendance(employeeId,month); return response.data; } catch(e) { return rejectWithValue(e.message || 'Attendance is unavailable'); } });
export const getDailyThunk = createAsyncThunk('attendance/daily',async (params,{rejectWithValue}) => { try { return (await fetchDailyAttendance(params)).data; } catch(e) { return rejectWithValue(e.message || 'Attendance is unavailable'); } });
const initialState = {month:currentMonth(),selectedEmployeeId:'me',individual:{data:null,loading:false,error:null,requestId:null},daily:{data:null,loading:false,error:null,requestId:null}};
const slice=createSlice({name:'attendance',initialState,reducers:{setAttendanceMonth:(s,a)=>{s.month=a.payload;},setAttendanceEmployeeId:(s,a)=>{s.selectedEmployeeId=a.payload;}},extraReducers:builder=>{
 for (const [thunk,key] of [[getAttendanceThunk,'individual'],[getDailyThunk,'daily']]) builder.addCase(thunk.pending,(s,a)=>{const queryKey=JSON.stringify(a.meta.arg); const previous=s[key]; s[key]={data:(key==='daily'||previous.queryKey===queryKey)?previous.data:null,loading:true,error:null,requestId:a.meta.requestId,queryKey,dataKey:previous.dataKey};}).addCase(thunk.fulfilled,(s,a)=>{if(s[key].requestId===a.meta.requestId)s[key]={data:a.payload,loading:false,error:null,requestId:null,queryKey:s[key].queryKey,dataKey:s[key].queryKey};}).addCase(thunk.rejected,(s,a)=>{if(s[key].requestId===a.meta.requestId){s[key].loading=false;s[key].error=a.payload || 'Attendance is unavailable';s[key].requestId=null;}});
}});
export const {setAttendanceMonth,setAttendanceEmployeeId}=slice.actions;
export default slice.reducer;
